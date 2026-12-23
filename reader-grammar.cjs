const {spawn}=require("node:child_process"), path=require("node:path"), os=require("node:os");
let worker;
function start(){
 const child=spawn(path.join(os.homedir(),".local/share/siele-reader/bin/python"),["-u",path.join(__dirname,"scripts/grammar.py")],{stdio:["pipe","pipe","ignore"],env:{...process.env,PYTHONUTF8:"1"}});
 const queue=[];
 const stop=()=>{
   if(worker===child)worker=null;
   child.kill();
   queue.splice(0).forEach(done=>done('{"error":true}'));
 };
 child.on("error",stop);child.on("exit",stop);child.stdin.on("error",stop);
 require("node:readline").createInterface({input:child.stdout}).on("line",line=>queue.shift()?.(line));
 child.request=(payload,res)=>{
   if(queue.length>=8){res.writeHead(429);return res.end()}
   const timer=setTimeout(stop,30000);
   queue.push(line=>{clearTimeout(timer);if(!res.destroyed){res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(line)}});
   child.stdin.write(JSON.stringify(payload)+"\n");
 };
 return child;
}
module.exports=async(req,res)=>{
 try{
   if(req.headers["content-type"]!=="application/json"||req.headers["sec-fetch-site"]==="cross-site")throw Error();
   let raw="";req.setEncoding("utf8");
   for await(const chunk of req){raw+=chunk;if(raw.length>6000)throw Error()}
   const {text,at}=JSON.parse(raw);
   if(typeof text!=="string"||!text.trim()||text.length>1500||(at!==undefined&&!Number.isInteger(at)))throw Error();
   (worker??=start()).request({text,at},res);
 }catch{res.writeHead(400);res.end()}
};
