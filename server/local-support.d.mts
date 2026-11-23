import type { IncomingMessage, ServerResponse } from 'node:http';
export function createLocalSupport(options: {root:string;env:Record<string,string>}): (req:IncomingMessage,res:ServerResponse,next:()=>void)=>Promise<void>;
