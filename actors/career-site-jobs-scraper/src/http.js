import { setTimeout as sleep } from 'node:timers/promises';
import { log } from 'apify';
import { ProxyAgent, fetch as undiciFetch } from 'undici';

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504, 520, 521, 522, 524]);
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

/**
 * HTTP client with per-host rate limiting, global concurrency cap, retries with
 * exponential backoff + jitter, Retry-After support, timeouts and proxy rotation.
 */
export class HttpClient {
    constructor({ proxyConfiguration, maxConcurrency = 5, maxRequestsPerMinute = 120, maxRetries = 4, timeoutSecs = 45 } = {}) {
        this.proxyConfiguration = proxyConfiguration;
        this.semaphore = new Semaphore(maxConcurrency);
        this.minIntervalMs = Math.ceil(60_000 / Math.max(1, maxRequestsPerMinute));
        this.maxRetries = maxRetries;
        this.timeoutMs = timeoutSecs * 1000;
        this.nextSlotByHost = new Map();
        this.agents = new Map();
        this.stats = { requests: 0, retries: 0, failures: 0 };
    }

    async waitForSlot(host) {
        const now = Date.now();
        const slot = Math.max(now, this.nextSlotByHost.get(host) ?? 0);
        this.nextSlotByHost.set(host, slot + this.minIntervalMs);
        if (slot > now) await sleep(slot - now);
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
     * @param {{ method?: string, json?: unknown, headers?: Record<string,string>, responseType?: 'json'|'text', allow404?: boolean }} [opts]
     */
    async request(url, opts = {}) {
        const { method = 'GET', json, headers = {}, responseType = 'json', allow404 = false } = opts;
        const host = new URL(url).host;
        let lastError;
        for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
            if (attempt > 0) {
                this.stats.retries++;
                const retryAfterMs = lastError?.retryAfterMs;
                const backoff = retryAfterMs ?? Math.min(30_000, 1000 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 500);
                log.debug('Retrying ' + method + ' ' + url + ' in ' + backoff + 'ms (attempt ' + (attempt + 1) + ')');
                await sleep(backoff);
            }
            try {
                return await this.semaphore.run(async () => {
                    await this.waitForSlot(host);
                    this.stats.requests++;
                    const res = await undiciFetch(url, {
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
                    if (res.status === 404 && allow404) {
                        await res.body?.cancel();
                        return null;
                    }
                    if (!res.ok) {
                        const body = (await res.text().catch(() => '')).slice(0, 300);
                        const err = new HttpError('HTTP ' + res.status + ' for ' + method + ' ' + url, { status: res.status, url, body });
                        err.retryable = RETRYABLE_STATUS.has(res.status);
                        const ra = Number(res.headers.get('retry-after'));
                        if (Number.isFinite(ra) && ra > 0) err.retryAfterMs = Math.min(ra * 1000, 60_000);
                        throw err;
                    }
                    const text = await res.text();
                    if (responseType === 'text') return { text, finalUrl: res.url };
                    try {
                        return JSON.parse(text);
                    } catch {
                        // Workday & co. sometimes answer with an HTML maintenance page and a 200.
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
                const retryable = err instanceof HttpError ? err.retryable : true; // network errors & timeouts are retryable
                if (!retryable || attempt === this.maxRetries) break;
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
