import { submitApplication } from '@/lib/agents/applications';
import { endpoint, PartnerError } from '@/lib/agents/db';
import { maxUpload } from '@/lib/agents/shared';

export async function POST(req: Request) {
  return endpoint(async () => {
    const limit = 2 * maxUpload + 64 * 1024;
    if (Number(req.headers.get('content-length')) > limit)
      throw new PartnerError(413, 'The upload is too large.');
    const reader = req.body?.getReader();
    if (!reader) throw new PartnerError(400, 'Upload the application form.');
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw new PartnerError(413, 'The upload is too large.');
      }
      chunks.push(new Uint8Array(value));
    }
    const body = new Response(new Blob(chunks), {
      headers: { 'Content-Type': req.headers.get('content-type') || '' },
    });
    let form: FormData;
    try {
      form = await body.formData();
    } catch {
      throw new PartnerError(400, 'Submit a multipart application form.');
    }
    return Response.json(await submitApplication(form), { status: 201 });
  });
}
