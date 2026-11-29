import { timingSafeEqual } from 'node:crypto';
import { revalidateTag, revalidatePath } from 'next/cache';
export const runtime='nodejs';
export async function POST(request) {
 const secret=process.env.REVALIDATE_SECRET || '';
 const supplied=request.headers.get('x-revalidate-secret') || '';
 if(secret.length<32 || Buffer.byteLength(supplied)!==Buffer.byteLength(secret) || !timingSafeEqual(Buffer.from(secret),Buffer.from(supplied))) return Response.json({success:false},{status:401});
 revalidateTag('public-content');
 revalidatePath('/', 'layout');
 return Response.json({success:true});
}
