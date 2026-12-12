import type { Server } from "http";
import { app, net, session } from "electron";
import type { Logger } from "./RemoteLogger";

const PROXY_HOSTS = [
  { host: "www.pathofexile.com", official: true },
  { host: "ru.pathofexile.com", official: true },
  { host: "pathofexile.tw", official: true },
  { host: "poe.game.qq.com", official: true },
  { host: "poe.kakaogames.com", official: true },
  { host: "jp.pathofexile.com", official: true },
  { host: "de.pathofexile.com", official: true },
  { host: "es.pathofexile.com", official: true },
  { host: "br.pathofexile.com", official: true },
  { host: "fr.pathofexile.com", official: true },
  { host: "th.pathofexile.com", official: true },
  { host: "poe.ninja", official: false },
  { host: "www.poeprices.info", official: false },
  // me :)
  { host: "api.exiledexchange2.dev", official: false },
];

function stripPartitionedCookies(ses: Electron.Session) {
  ses.webRequest.onHeadersReceived((details, next) => {
    // Cloudflare sets cookies with Partitioned attribute, however `net.request` API
    // doesn't provide a way to specify partition key, so we simply remove it.
    const cookies = details.responseHeaders?.["set-cookie"];
    if (cookies) {
      details.responseHeaders!["set-cookie"] = cookies.map((cookie) => {
        return cookie
          .split(";")
          .filter((part) => part.trim().toLowerCase() !== "partitioned")
          .join(";");
      });
    }
    next({ responseHeaders: details.responseHeaders });
  });
}

// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class HttpProxy {
  constructor(server: Server, logger: Logger) {
    server.addListener("request", (req, res) => {
      if (!req.url?.startsWith("/proxy/")) return;
      const host = req.url.split("/", 3)[2];

      const official = PROXY_HOSTS.find(
        (entry) => entry.host === host,
      )?.official;
      if (official === undefined) return req.destroy();

      for (const key in req.headers) {
        if (
          key.startsWith("sec-") ||
          key === "host" ||
          key === "origin" ||
          key === "content-length"
        ) {
          // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
          delete req.headers[key];
        }
      }

      const isTencent = host === "poe.game.qq.com";
      const isWhisperPost =
        official &&
        req.method === "POST" &&
        /^\/proxy\/[^/]+\/api\/trade2?\/whisper(?:\?|$)/.test(req.url);
      // 腾讯接口未登录时可能 302 跳转到登录页。渲染层的 fetch 会自动跟随跳转并因跨域失败，
      // 因此 API 请求的跳转统一转换成 401 + 错误码 8，与腾讯接口未登录时的返回保持一致。
      const isTencentApi = isTencent && /^\/proxy\/[^/]+\/api\//.test(req.url);
      const proxyReq = net.request({
        url: "https://" + req.url.slice("/proxy/".length),
        method: req.method,
        headers: {
          ...req.headers,
          ...(isWhisperPost
            ? {
                "origin": `https://${host}`,
                "referer": `https://${host}/trade2/search/poe2`,
                "x-requested-with": "XMLHttpRequest",
              }
            : {}),
          "user-agent": app.userAgentFallback,
        },
        useSessionCookies: true,
        redirect: isTencent ? "manual" : "follow",
        referrerPolicy: "no-referrer-when-downgrade",
      });
      proxyReq.addListener(
        "redirect",
        (statusCode, _method, _redirectUrl, responseHeaders) => {
          if (isTencent) {
            if (!res.headersSent) {
              if (isTencentApi) {
                res.writeHead(401, { "content-type": "application/json" });
                res.end(
                  JSON.stringify({
                    error: { code: 8, message: "Unauthorized" },
                  }),
                );
              } else {
                res.writeHead(statusCode, responseHeaders);
                res.end();
              }
            }
            proxyReq.abort();
          } else {
            proxyReq.followRedirect();
          }
        },
      );
      proxyReq.addListener("response", (proxyRes) => {
        try {
          const resHeaders = { ...proxyRes.headers };
          delete resHeaders["content-encoding"];
          res.writeHead(
            proxyRes.statusCode,
            proxyRes.statusMessage,
            resHeaders,
          );
          (proxyRes as unknown as NodeJS.ReadableStream).pipe(res);
        } catch (error) {
          logger.write(`error [proxy] ${(error as Error).message} (${host})`);
          res.destroy();
        }
      });
      proxyReq.addListener("error", (err) => {
        logger.write(`error [proxy] ${err.message} (${host})`);
        res.destroy(err);
      });

      req.pipe(proxyReq as unknown as NodeJS.WritableStream);
    });
    stripPartitionedCookies(session.defaultSession);
  }
}
