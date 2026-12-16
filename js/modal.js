document.addEventListener("DOMContentLoaded",function(){
var m=document.getElementById("modal");if(!m)return;var body=m.querySelector(".mbody"),last;
function close(){m.classList.remove("open");if(last)last.focus()}
document.querySelectorAll("[data-case]").forEach(function(a){a.addEventListener("click",function(e){e.preventDefault();last=a;var s=document.getElementById(a.dataset.case);body.innerHTML=s.innerHTML;m.classList.add("open");m.querySelector(".x").focus()})});
m.querySelector(".x").addEventListener("click",close);m.addEventListener("click",function(e){if(e.target===m)close()});document.addEventListener("keydown",function(e){if(e.key==="Escape")close()});
});