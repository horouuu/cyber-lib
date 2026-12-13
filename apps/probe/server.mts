import http, { type IncomingMessage, type ServerResponse } from "node:http";

const HOST: string = "127.0.0.1"
const PORT: number = 8080;

const server = http.createServer()