type Req = { headers: Record<string, string | string[] | undefined> };
type Res = {
  setHeader: (key: string, value: string) => void;
  json: (body: unknown) => void;
};
export default function handler(req: Request | Req, res?: Res) {
  const value =
    req instanceof Request
      ? req.headers.get('x-vercel-ip-country')
      : req.headers['x-vercel-ip-country'];
  const country =
    typeof value === 'string' && /^[A-Z]{2}$/.test(value) ? value : null;
  if (!res)
    return Response.json(
      { country },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  res.setHeader('Cache-Control', 'private, no-store');
  res.json({ country });
}
