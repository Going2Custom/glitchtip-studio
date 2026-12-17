import type { IncomingMessage, ServerResponse } from 'node:http'
export function handleProxy(req: IncomingMessage, res: ServerResponse): Promise<boolean>
