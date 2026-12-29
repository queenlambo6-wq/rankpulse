import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";

export interface HttpResponseData {
  ok: boolean;
  status: number;
  headers: Record<string, string>;
  body: string;
  finalUrl: string;
  redirectHops: number;
  elapsedMs: number;
}

export interface HttpRequestOptions {
  method?: "GET" | "POST" | "HEAD";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  followRedirects?: boolean;
  maxRedirects?: number;
  maxBytes?: number;
}

function singleRequest(
  urlStr: string,
  options: HttpRequestOptions
): Promise<{
  status: number;
  headers: Record<string, string>;
  body: string;
}> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const isHttps = parsed.protocol === "https:";
    const mod = isHttps ? https : http;
    const timeoutMs = options.timeoutMs ?? 15000;
    const maxBytes = options.maxBytes ?? 1_500_000;

    const reqHeaders: Record<string, string> = {
      "Accept-Encoding": "gzip, deflate, br",
      ...(options.headers || {}),
    };
    if (options.body && !reqHeaders["Content-Length"] && !reqHeaders["content-length"]) {
      reqHeaders["Content-Length"] = String(Buffer.byteLength(options.body, "utf8"));
    }

    const req = mod.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: options.method || "GET",
        headers: reqHeaders,
        family: 4, // Explicit IPv4 avoids Windows/VPN Node 22 undici IPv6 connect timeouts
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let received = 0;

        const flatHeaders: Record<string, string> = {};
        for (const [k, v] of Object.entries(res.headers)) {
          if (typeof v === "string") flatHeaders[k.toLowerCase()] = v;
          else if (Array.isArray(v)) flatHeaders[k.toLowerCase()] = v.join(", ");
        }

        const encoding = (flatHeaders["content-encoding"] || "").toLowerCase();
        let stream: NodeJS.ReadableStream = res;
        if (options.method !== "HEAD") {
          if (encoding.includes("br")) {
            stream = res.pipe(zlib.createBrotliDecompress());
          } else if (encoding.includes("gzip")) {
            stream = res.pipe(zlib.createGunzip());
          } else if (encoding.includes("deflate")) {
            stream = res.pipe(zlib.createInflate());
          }
        }

        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          const buf = Buffer.concat(chunks);
          resolve({
            status: res.statusCode ?? 0,
            headers: flatHeaders,
            body: buf.toString("utf8"),
          });
        };

        stream.on("data", (chunk: Buffer | string) => {
          const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (received < maxBytes) {
            chunks.push(b.subarray(0, maxBytes - received));
            received += b.length;
          }
        });
        stream.on("end", finish);
        stream.on("error", () => finish());
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
    });
    req.on("error", (err) => reject(err));

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

export async function httpRequest(
  urlStr: string,
  options: HttpRequestOptions = {}
): Promise<HttpResponseData> {
  const started = performance.now();
  const follow = options.followRedirects ?? true;
  const maxRedirects = options.maxRedirects ?? 5;

  let currentUrl = urlStr;
  let hops = 0;

  for (let i = 0; i <= maxRedirects; i++) {
    const res = await singleRequest(currentUrl, options);
    if (
      follow &&
      res.status >= 300 &&
      res.status < 400 &&
      res.headers["location"] &&
      i < maxRedirects
    ) {
      currentUrl = new URL(res.headers["location"], currentUrl).toString();
      hops++;
      continue;
    }

    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      headers: res.headers,
      body: res.body,
      finalUrl: currentUrl,
      redirectHops: hops,
      elapsedMs: Math.round(performance.now() - started),
    };
  }

  throw new Error(`Exceeded maximum redirect hops (${maxRedirects}).`);
}
