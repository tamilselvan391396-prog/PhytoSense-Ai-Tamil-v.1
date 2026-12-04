
const $=id=>document.getElementById(id);
let coords=null, weatherData=null, placeName="", reminders=JSON.parse(localStorage.getItem("phytoReminders")||"[]");
let deferredInstall=null;
const api=path=>fetch(path,{headers:{"Content-Type":"application/json"}});
function lang(){return $("language").value}
function tr(ta,en){return lang()==="en"?en:ta}
function applyLanguage(){document.documentElement.lang=lang()==="en"?"en":"ta";document.querySelectorAll("[data-ta]").forEach(el=>el.textContent=lang()==="en"?el.dataset.en:el.dataset.ta);$("chatInput").placeholder=tr("உங்கள் கேள்வியை இங்கே எழுதுங்கள்...","Type your question here...");}
$("language").addEventListener("change",applyLanguage);applyLanguage();

function addBubble(text,who){const d=document.createElement("div");d.className="bubble "+who;d.textContent=text;$("chatMessages").appendChild(d);$("chatMessages").scrollTop=$("chatMessages").scrollHeight;return d}
async function getWeather(){
 if(!coords)return;
 try{
  const r=await api("/api/weather"); // replaced below with POST
 }catch(e){}
 try{
  const r=await fetch("/api/weather",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(coords)});
  if(!r.ok)throw new Error(await r.text());weatherData=await r.json();const c=weatherData.current,d=weatherData.daily;
  $("temp").textContent=Math.round(c.temperature_2m)+"°C";$("weatherDesc").textContent=weatherCode(c.weather_code);
  $("humidity").textContent=c.relative_humidity_2m+"%";$("rain").textContent=(d.precipitation_probability_max?.[0]??"--")+"%";$("wind").textContent=c.wind_speed_10m+" km/h";
  $("forecast").innerHTML=d.time.map((day,i)=>`<span>${new Date(day).toLocaleDateString(undefined,{weekday:"short"})}: ${Math.round(d.temperature_2m_min[i])}–${Math.round(d.temperature_2m_max[i])}°C · Rain ${d.precipitation_probability_max[i]??"--"}%</span>`).join("");
 }catch(e){$("weatherDesc").textContent="Weather unavailable. Try again later."}
}
function weatherCode(code){if(code===0)return "Clear sky";if([1,2,3].includes(code))return "Partly cloudy";if([45,48].includes(code))return "Fog";if([51,53,55,61,63,65,80,81,82].includes(code))return "Rain / drizzle";if([95,96,99].includes(code))return "Thunderstorm";return "Current conditions"}
function setPlace(name,lat,lon){placeName=name;coords={latitude:lat,longitude:lon};$("placeText").textContent=name||"Farm location";$("coords").textContent=`${lat.toFixed(4)}, ${lon.toFixed(4)}`;localStorage.setItem("phytoPlace",JSON.stringify({name,...coords}));getWeather()}
$("locBtn").onclick=()=>{if(!navigator.geolocation){alert("Location is not supported on this device.");return}navigator.geolocation.getCurrentPosition(async p=>{const {latitude,longitude}=p.coords;let name="My farm location";try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=en&format=json`);const j=await r.json();name=j.results?.[0]?.name||name}catch(e){}setPlace(name,latitude,longitude)},()=>alert("Please allow location access, or enter your village/district below."),{enableHighAccuracy:true,timeout:12000})};
$("savePlace").onclick=async()=>{const q=$("manualPlace").value.trim();if(!q)return;try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=en&format=json`);const j=await r.json();if(!j.results?.length)throw new Error("Location not found");const x=j.results[0];setPlace([x.name,x.admin1,x.country].filter(Boolean).join(", "),x.latitude,x.longitude)}catch(e){alert("Could not find that place. Try village + district.")}};
const saved=JSON.parse(localStorage.getItem("phytoPlace")||"null");if(saved){$("manualPlace").value=saved.name;setPlace(saved.name,saved.latitude,saved.longitude)}

$("chatForm").onsubmit=async e=>{e.preventDefault();const message=$("chatInput").value.trim();if(!message)return;$("chatInput").value="";addBubble(message,"user");const pending=addBubble("Thinking…","bot");try{const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message,language:lang(),crop:$("cropName").value||$("waterCrop").value,location:placeName,context:{weather:weatherData?.current||{}}})});const j=await r.json();if(!r.ok)throw new Error(j.detail||"AI request failed");pending.textContent=j.answer}catch(err){pending.textContent="Error: "+err.message}}
document.querySelectorAll("[data-q-ta]").forEach(b=>b.onclick=()=>{$("chatInput").value=lang()==="en"?b.dataset.qEn:b.dataset.qTa;$("chatForm").requestSubmit()});

$("analyzeBtn").onclick=async()=>{const f=$("plantImage").files[0];if(!f){alert("Choose or take a plant photo first.");return}const out=$("plantResult");out.hidden=false;out.textContent="Analyzing photo…";const reader=new FileReader();reader.onload=async()=>{try{const r=await fetch("/api/analyze-plant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image_data:reader.result,crop:$("cropName").value,language:lang(),location:placeName})});const j=await r.json();if(!r.ok)throw new Error(j.detail||"Analysis failed");out.textContent=j.answer}catch(e){out.textContent="Error: "+e.message}};reader.readAsDataURL(f)};

function renderReminders(){$("reminderList").innerHTML="";reminders.forEach((x,i)=>{const d=document.createElement("div");d.className="reminder-item";const s=document.createElement("span");s.textContent=`💧 ${x.crop} · ${x.time} · ${x.days==="daily"?"Daily":"Alternate days"}`;const b=document.createElement("button");b.textContent="✕";b.className="ghost";b.onclick=()=>{reminders.splice(i,1);saveReminders()};d.append(s,b);$("reminderList").append(d)})}
function saveReminders(){localStorage.setItem("phytoReminders",JSON.stringify(reminders));renderReminders()}
$("addReminder").onclick=async()=>{const crop=$("waterCrop").value.trim(),time=$("waterTime").value;if(!crop||!time){alert("Enter crop and watering time.");return}if("Notification"in window&&Notification.permission==="default"){await Notification.requestPermission()}reminders.push({crop,time,days:$("waterDays").value,last:""});saveReminders()};
renderReminders();
function checkReminders(){const now=new Date(),today=now.toISOString().slice(0,10),hm=now.toTimeString().slice(0,5),day=Math.floor((Date.now()/86400000));reminders.forEach(x=>{const due=x.days==="daily"||day%2===0;if(due&&x.time===hm&&x.last!==today){if("Notification"in window&&Notification.permission==="granted")new Notification("PhytoSense – Water reminder",{body:`Time to check watering for ${x.crop}. Check soil moisture before irrigating.`});else addBubble(`💧 Water reminder: Check soil moisture for ${x.crop}.`,"bot");x.last=today;localStorage.setItem("phytoReminders",JSON.stringify(reminders))}})}
setInterval(checkReminders,30000);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("installBtn").hidden=false});$("installBtn").onclick=async()=>{if(deferredInstall){deferredInstall.prompt();deferredInstall=null}};
if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
