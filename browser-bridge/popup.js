const $ = (id) => document.getElementById(id);
const supportedHosts = [
  /(^|\\.)ark\\.xiaohongshu\\.com$/,
  /(^|\\.)compass\\.jinritemai\\.com$/,
  /(^|\\.)creator\\.douyin\\.com$/,
  /(^|\\.)channels\\.weixin\\.qq\\.com$/,
  /(^|\\.)mp\\.weixin\\.qq\\.com$/,
  /(^|\\.)myseller\\.taobao\\.com$/,
  /(^|\\.)sycm\\.taobao\\.com$/
];
function platformOf(host){
  if(host.includes("xiaohongshu"))return "xiaohongshu";
  if(host.includes("douyin")||host.includes("jinritemai"))return "douyin";
  if(host.includes("channels.weixin")||host.includes("mp.weixin"))return "channels";
  if(host.includes("taobao"))return "taobao";
  return "unknown";
}
$("capture").addEventListener("click", async () => {
  const button=$("capture"),status=$("status");
  button.disabled=true;status.textContent="正在读取当前标签页的可见内容……";
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.id||!tab.url)throw new Error("无法读取当前标签页。");
    const url=new URL(tab.url);
    if(!supportedHosts.some(re=>re.test(url.hostname)))throw new Error("当前页面暂未适配。请打开小红书千帆、抖音电商/创作者、视频号或淘宝商家后台。");
    const [result]=await chrome.scripting.executeScript({
      target:{tabId:tab.id},
      func:()=>{
        const raw=(document.body?.innerText||"").split(/\\r?\\n/).map(s=>s.trim()).filter(Boolean);
        const labels=[
          ["支付金额","payment_amount"],["支付订单数","paid_orders"],["商品点击人数","product_click_users"],
          ["退款金额(支付时间)","refund_amount"],["退款率(支付时间)","refund_rate"],["支付转化率","conversion_rate"],
          ["支付人数","buyers"],["客单价","average_order_value"],["广告支付金额","ad_spend"],
          ["可提现余额","withdrawable_balance"],["播放量","views"],["总播放量","views"],
          ["播放次数","views"],["阅读量","reads"],["总阅读量","reads"],["曝光量","impressions"],
          ["点赞数","likes"],["点赞","likes"],["评论数","comments"],["评论","comments"],
          ["分享数","shares"],["分享","shares"],["收藏数","favorites"],["收藏","favorites"],
          ["新增粉丝","followers_gained"],["涨粉","followers_gained"],["完播率","completion_rate"],
          ["成交金额","gmv"],["成交订单","orders"],["成交人数","buyers"]
        ];
        const found=[];
        for(let i=0;i<raw.length;i++){
          for(const [label,key] of labels){
            if(raw[i]===label||raw[i].startsWith(label+" ")){
              let value=raw[i].slice(label.length).trim();
              if(!value){for(let j=i+1;j<Math.min(raw.length,i+4);j++){if(/^(?:¥|￥)?-?[\\d,]+(?:\\.\\d+)?%?$/.test(raw[j])){value=raw[j];break;}}}
              if(value&&!found.some(x=>x.label===label))found.push({label,key,value});
            }
          }
        }
        return {title:document.title||"",metrics:found.slice(0,80),lineCount:raw.length};
      }
    });
    const host=url.hostname,platform=platformOf(host);
    const payload={
      schema:"nalan-browser-capture",version:1,source:"chrome-extension",
      capturedAt:new Date().toISOString(),platform,
      page:{title:result.result.title,origin:url.origin,path:url.pathname},
      metrics:result.result.metrics
    };
    if(!payload.metrics.length)throw new Error("页面上没有识别到已适配的指标。请进入数据总览/作品列表页面后重试。");
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const href=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=href;a.download="nalan-capture-"+platform+"-"+new Date().toISOString().slice(0,10)+".json";
    document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(href);
    status.textContent="采集成功：识别到 "+payload.metrics.length+" 项指标。文件已下载，请在 NALAN 工作台「数据接入」中导入。";
  }catch(error){status.textContent="采集未完成： "+(error?.message||String(error));}
  finally{button.disabled=false;}
});