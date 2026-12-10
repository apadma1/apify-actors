import { setTimeout as sleep } from 'node:timers/promises';
import { log } from 'apify';
import { ProxyAgent, fetch as undiciFetch } from 'undici';

export const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504, 520, 521, 522, 524]);
/** Statuses that mean "this IP is blocked" – retryable only when we can rotate to a new proxy IP. */
export const BLOCKED_STATUS = new Set([403, 429]);
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export class HttpError extends Error {
    constructor(message, { status, url, body } = {}) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        this.url = url;
        this.body = body;
    }
}

/** Simple counting semaphore used to cap global concurrency. */
export class Semaphore {
    constructor(max) {
        this.max = Math.max(1, max);
        this.active = 0;
        this.queue = [];
    }
    async acquire() {
        if (this.active < this.max) {
            this.active++;
            return;
        }
        await new Promise((resolve) => this.queue.push(resolve));
        this.active++;
    }
    release() {
        this.active--;
        const next = this.queue.shift();
        if (next) next();
    }
    async run(fn) {
        await this.acquire();
        try {
            return await fn();
        } finally {
            this.release();
        }
    }
}

/** Decide whether a failed attempt should be retried. Exported for unit tests. */
export function isRetryable(err, { hasProxy = false } = {}) {
    if (!(err instanceof HttpError)) return true; // network errors & timeouts
    if (err.retryable) return true;
    return hasProxy && BLOCKED_STATUS.has(err.status);
}

/** Exponential backoff with jitter, honouring Retry-After. Exported for unit tests. */
export function backoffMs(attempt, retryAfterMs, random = Math.random) {
    if (retryAfterMs != null) return retryAfterMs;
    return Math.min(30_000, 1000 * 2 ** (attempt - 1)) + Math.floor(random() * 500);
}

/**
 * HTTP client with per-host rate limiting, global concurrency cap, retries with
 * exponential backoff + jitter, Retry-After support, timeouts and proxy rotation.
 * A 403/429 is retried on a fresh proxy IP when a proxy is configured.
 */
export class HttpClient {
    constructor({
        proxyConfiguration,
        maxConcurrency = 3,
        maxRequestsPerMinute = 60,
        maxRetries = 4,
        timeoutSecs = 45,
        fetchImpl = undiciFetch,
        sleepImpl = sleep,
    } = {}) {
        this.proxyConfiguration = proxyConfiguration;
        this.semaphore = new Semaphore(maxConcurrency);
        this.minIntervalMs = Math.ceil(60_000 / Math.max(1, maxRequestsPerMinute));
        this.maxRetries = maxRetries;
        this.timeoutMs = timeoutSecs * 1000;
        this.fetchImpl = fetchImpl;
        this.sleepImpl = sleepImpl;
        this.nextSlotByHost = new Map();
        this.agents = new Map();
        this.stats = { requests: 0, retries: 0, failures: 0, blocked: 0 };
    }

    setProxyConfiguration(proxyConfiguration) {
        this.proxyConfiguration = proxyConfiguration;
        this.agents.clear();
    }

    async waitForSlot(host) {
        const now = Date.now();
        const slot = Math.max(now, this.nextSlotByHost.get(host) ?? 0);
        this.nextSlotByHost.set(host, slot + this.minIntervalMs);
        if (slot > now) await this.sleepImpl(slot - now);
    }

    async dispatcher() {
        if (!this.proxyConfiguration) return undefined;
        const proxyUrl = await this.proxyConfiguration.newUrl();
        if (!proxyUrl) return undefined;
        if (!this.agents.has(proxyUrl)) {
            if (this.agents.size > 50) this.agents.clear();
            this.agents.set(proxyUrl, new ProxyAgent(proxyUrl));
        }
        return this.agents.get(proxyUrl);
    }

    /**
     * @param {string} url
     * @param {{ method?: string, json?: unknown, headers?: Record<string,string>, responseType?: 'json'|'text' }} [opts]
     */
    async request(url, opts = {}) {
        const { method = 'GET', json, headers = {}, responseType = 'json' } = opts;
        const host = new URL(url).host;
        let lastError;
        for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
            if (attempt > 0) {
                this.stats.retries++;
                const wait = backoffMs(attempt, lastError?.retryAfterMs);
                log.debug('Retrying ' + method + ' ' + url + ' in ' + wait + 'ms (attempt ' + (attempt + 1) + ')');
                await this.sleepImpl(wait);
            }
            try {
                return await this.semaphore.run(async () => {
                    await this.waitForSlot(host);
                    this.stats.requests++;
                    const res = await this.fetchImpl(url, {
                        method,
                        headers: {
                            'user-agent': USER_AGENT,
                            accept: responseType === 'json' ? 'application/json' : 'text/html,application/xhtml+xml,*/*',
                            'accept-language': 'en-US,en;q=0.9',
                            ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
                            ...headers,
                        },
                        body: json !== undefined ? JSON.stringify(json) : undefined,
                        dispatcher: await this.dispatcher(),
                        signal: AbortSignal.timeout(this.timeoutMs),
                        redirect: 'follow',
                    });
                    if (!res.ok) {
                        const body = (await res.text().catch(() => '')).slice(0, 2000);
                        const err = new HttpError('HTTP ' + res.status + ' for ' + method + ' ' + url, { status: res.status, url, body });
                        err.retryable = RETRYABLE_STATUS.has(res.status);
                        if (BLOCKED_STATUS.has(res.status)) this.stats.blocked++;
                        const ra = Number(res.headers?.get?.('retry-after'));
                        if (Number.isFinite(ra) && ra > 0) err.retryAfterMs = Math.min(ra * 1000, 60_000);
                        throw err;
                    }
                    const text = await res.text();
                    if (responseType === 'text') return { text, finalUrl: res.url };
                    try {
                        return JSON.parse(text);
                    } catch {
                        const err = new HttpError('Expected JSON but got non-JSON response from ' + url, {
                            status: res.status,
                            url,
                            body: text.slice(0, 200),
                        });
                        err.retryable = true;
                        throw err;
                    }
                });
            } catch (err) {
                lastError = err;
                if (!isRetryable(err, { hasProxy: !!this.proxyConfiguration }) || attempt === this.maxRetries) break;
            }
        }
        this.stats.failures++;
        throw lastError;
    }
}

/** Run async fn over items with limited parallelism, preserving order of results. */
export async function mapLimit(items, limit, fn) {
    const results = new Array(items.length);
    let i = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (i < items.length) {
            const idx = i++;
            results[idx] = await fn(items[idx], idx);
        }
    });
    await Promise.all(workers);
    return results;
}
