import {readStatus} from '../lib/odyssey-status.mjs';
export default async function handler(req,res){
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({available:false});}
 try{
 const state=await readStatus(process.env.GENLAYER_PORTAL_API_KEY);
 res.setHeader('Cache-Control','public, s-maxage=60, stale-while-revalidate=120');
 return res.status(200).json(state);
 }catch{
 res.setHeader('Cache-Control','no-store');
 return res.status(503).json({available:false});
 }
}
