import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { EventEmitter } from "node:events";

const HOST: string = "0.0.0.0";
const PORT: number = 80;

const events = new EventEmitter();

type SerializedRequest = {
  method: IncomingMessage["method"];
  url: string;
  httpVersion: string;
  headers: IncomingMessage["headers"];
  body: string;
};

class RequestSerializer {
  request: SerializedRequest;

  private constructor(req: SerializedRequest) {
    this.request = req;
  }

  static async serializeRequest(
    req: IncomingMessage,
  ): Promise<SerializedRequest> {
    const chunks: Buffer[] = [];

    for await (const chunk of req) {
      chunks.push(chunk);
    }

    const body = Buffer.concat(chunks).toString("utf-8");

    return {
      method: req.method,
      url: req.url!,
      httpVersion: req.httpVersion,
      headers: req.headers,
      body,
    };
  }

  static async create(req: IncomingMessage) {
    const request = await RequestSerializer.serializeRequest(req);
    return new RequestSerializer(request);
  }

  capitalizeHeader(str: string) {
    return str.replace(
      /(^|-)([a-z])/g,
      (_, prefix, char) => prefix + char.toUpperCase(),
    );
  }

  toString(enable: Set<"request" | "headers" | "body"> = new Set()) {
    const requestString = `${this.request.method} ${this.request.url} HTTP/${this.request.httpVersion}\n`;

    const headers = this.request.headers;
    const k = Object.keys(headers);
    const stringPairs = k.map((key) => {
      const capitalized = this.capitalizeHeader(key);
      const value = headers[key];
      return value ? `${capitalized}: ${value}` : "";
    });

    const headerString = stringPairs.join("\n");

    const whitelisting = enable.size > 0;
    const requestEnabled = enable.has("request");
    const headersEnabled = enable.has("headers");
    const bodyEnabled = enable.has("body");

    if (whitelisting) {
      return (
        (requestEnabled ? requestString : "") +
        (headersEnabled ? headerString : "")
      );
    } else {
      return requestString + "\n" + headerString;
    }
  }
}

    const allowedOrigins = new Set<string>([
      "https://library.coronne.io",
      "http://library.coronne.io",
    ]);

const server = http.createServer(
  async (req: IncomingMessage, res: ServerResponse) => {
    const incomingUrl = new URL(`http://${HOST}:${PORT}${req.url!}`);
    if (incomingUrl.pathname === "/origins") {
      const isValidOrigin = (origin: string): boolean => {
        try {
          const url = new URL(origin);

          return (
            (url.protocol === "http:" || url.protocol === "https:") &&
            url.origin === origin
          );
        } catch {
          return false;
        }
      };

      res.setHeaders(
        new Headers({
          "Content-Type": "application/json",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "access-control-allow-origin": "https://library.coronne.io",
        }),
      );

      if (req.method === "POST") {
        const origin = incomingUrl.searchParams.get("origin");
        if (!origin || !isValidOrigin(origin)) {
          res.statusCode = 400;
          return res.end(
            JSON.stringify({ message: `Invalid or missing origin` }),
          );
        }

        if (allowedOrigins.size >= 100 && !allowedOrigins.has(origin)) {
          res.statusCode = 409;
          return res.end(
            JSON.stringify({
              message: "Origin limit reached",
            }),
          );
        }

        allowedOrigins.add(origin);
        return res.end(JSON.stringify({ message: `Added origin ${origin}` }));
      }

      if (req.method === "DELETE") {
        const origin = incomingUrl.searchParams.get("origin");
        if (origin && allowedOrigins.delete(origin)) {
          return res.end(
            JSON.stringify({ message: `Deleted origin ${origin}` }),
          );
        } else if (origin) {
          res.statusCode = 404;
          return res.end(
            JSON.stringify({ message: `Origin ${origin} not found` }),
          );
        } else {
          res.statusCode = 400;
          return res.end(JSON.stringify({ message: `Missing origin` }));
        }
      }

      if (req.method === "GET") {
        return res.end(JSON.stringify({ hosts: [...allowedOrigins] }));
      }

      if (req.method === "OPTIONS") {
        res.statusCode = 204;
        res.setHeaders(
          new Headers({
            "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          }),
        );
        return res.end();
      }

      res.statusCode = 405;
      res.setHeader("Allow", "GET, POST, DELETE, OPTIONS");
      return res.end();
    }

    if (req.url === "/logs") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "access-control-allow-origin": "https://library.coronne.io",
      });

      var counter = 0;
      res.flushHeaders();
      res.write(": Connected!\n\n");

      const callback = (s: RequestSerializer) => {
        const formatSSE = (str: string): string =>
          str
            .split(/\r\n|\r|\n/)
            .map((l) => `data: ${l}`)
            .join("\n");

        const header: string = `data: ----- REQUEST ${counter + 1} -----\n`;
        res.write(counter === 0 ? header : "\n" + header);
        res.write(formatSSE(s.toString()) + "\n");
        res.write(header);

        counter += 1;
      };

      const heartbeat = setInterval(() => {
        res.write(": heartbeat\n\n");
      }, 15_000);

      events.on("log", callback);

      res.once("close", () => {
        clearInterval(heartbeat);
        events.off("log", callback);
      });

      return;
    }

    if (incomingUrl.pathname !== "/logs") {
      const origin = req.headers["origin"];

      if (origin && allowedOrigins.has(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
      }

      res.writeHead(200, {
        "Content-Type": "text/plain",
        "Cache-Control": "no-cache",
        "access-control-allow-headers": "X-Pwn",
        Vary: "Origin",
      });
      const serializer = await RequestSerializer.create(req);
      events.emit("log", serializer.toString());
    }

    res.write("Hello :)\n");
    res.end("Don't send anything sensitive here!");
  },
);

server.listen(PORT, HOST, () => {
  console.log(`Probe server listening on http://${HOST}:${PORT}`);
});
