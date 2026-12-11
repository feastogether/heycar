// No Electron dependency: the print boundary is injected and tested without real paper.
class PrintWorker{
 constructor({api,print,load,save,status=()=>{}}){Object.assign(this,{api,print,load,save,status});this.busy=false;}
 async flush(journal){for(const [id,row]of Object.entries(journal)){if(row.acked)continue;if(row.state==='processing'){row.state='uncertain';row.error='程式曾在送印途中中斷，請核對是否已出紙';this.save(journal);}await this.api('mail_print_ack',{job_id:id,claim_token:row.claim_token,outcome:row.state,error:row.error||''});row.acked=true;this.save(journal);}}
 async tick(){if(this.busy)return 30000;this.busy=true;try{const journal=this.load();await this.flush(journal);const {job}=await this.api('mail_print_pull');if(!job){this.status('已連線，等待工作');return 30000;}
  if(journal[job.id]){await this.flush(journal);return 1000;}
  journal[job.id]={claim_token:job.claim_token,state:'processing',acked:false};this.save(journal);this.status('正在送印');
  try{await this.print(job);journal[job.id].state='spooled';}catch(e){journal[job.id].state=e.beforePrint?'failed':'uncertain';journal[job.id].error=e.safeMessage||'送印未確認，請在寄信管理核對結果';}
  this.save(journal);await this.flush(journal);this.status(journal[job.id].state==='spooled'?'已送至 Windows 列印佇列':'工作需核對，請查看寄信管理');return 1000;
 }finally{this.busy=false;}}
}
module.exports={PrintWorker};
