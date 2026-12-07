import { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./location-picker.css";
import { readPendingDrafts, removePendingDraft, savePendingDraft } from "./offlineStore.js";

const SEED = [
  { id:"RL-2048", need:"Safe drinking water", area:"Eastbank · Block C", age:"8 min", status:"Needs review", priority:"Review soon", signal:"Water access interrupted", people:5, assigned:null, volunteerId:null, lat:12.978, lng:77.601, privateLocation:"12 Sample Lane, Eastbank", contact:"Requester opted to share a callback number" },
  { id:"RL-2047", need:"Evacuation support", area:"Riverside · North", age:"14 min", status:"Assigned", priority:"Urgent review", signal:"Household reports rising water", people:3, assigned:"Maya Rao", volunteerId:"vol-1", lat:12.966, lng:77.584, privateLocation:"4 Example Court, Riverside", contact:"Private contact on file" },
  { id:"RL-2046", need:"Dry bedding", area:"Market quarter", age:"21 min", status:"In progress", priority:"Routine review", signal:"Shelter supplies requested", people:2, assigned:"Arjun Das", volunteerId:"vol-2", lat:12.985, lng:77.579, privateLocation:"Market quarter sample collection point", contact:"Private contact on file" },
  { id:"RL-2042", need:"Medication pickup", area:"West garden · Block A", age:"44 min", status:"Resolved", priority:"Routine review", signal:"Pickup coordinated by local team", people:1, assigned:"Maya Rao", volunteerId:"vol-1", lat:12.956, lng:77.606, privateLocation:"West garden sample address", contact:"Private contact on file" },
];
const VOLUNTEERS = [
  { id:"vol-1", name:"Maya Rao", initials:"MR", area:"Eastbank", status:"On assignment", color:"coral" },
  { id:"vol-2", name:"Arjun Das", initials:"AD", area:"Market quarter", status:"On assignment", color:"blue" },
  { id:"vol-3", name:"Nila Thomas", initials:"NT", area:"North side", status:"Available", color:"gold" },
];
const RESOURCES = [
  { id:"RS-31", name:"Drinking water", amount:"48 cases", place:"Eastbank hub", marker:"W", tone:"teal", lat:12.974, lng:77.592 },
  { id:"RS-28", name:"Dry blankets", amount:"26 kits", place:"Market quarter store", marker:"B", tone:"purple", lat:12.981, lng:77.587 },
  { id:"RS-22", name:"Inflatable boat", amount:"1 available", place:"North side depot", marker:"R", tone:"orange", lat:12.991, lng:77.598 },
];
const NAV = [{id:"overview",label:"Overview",icon:"▦"},{id:"requests",label:"Requests",icon:"◎"},{id:"resources",label:"Resources",icon:"◈"},{id:"volunteers",label:"Volunteers",icon:"♧"}];
const Icon = ({ children, className="" }) => <span aria-hidden="true" className={"icon "+className}>{children}</span>;

export default function App() {
  const [requests, setRequests] = useState(SEED);
  const [page, setPage] = useState("overview");
  const [role, setRole] = useState("coordinator");
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState([]);
  const [selectedId, setSelectedId] = useState("RL-2048");
  const [privateShown, setPrivateShown] = useState(false);
  const [toast, setToast] = useState("");
  const [filter, setFilter] = useState("All requests");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({need:"Safe drinking water",area:"",people:"1",details:"",contact:"",pin:null});
  const selected = requests.find((item) => item.id === selectedId);
  const reviewCount = requests.filter((item) => item.status === "Needs review").length;
  const openCount = requests.filter((item) => item.status !== "Resolved").length;
  const resident = role === "resident";

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update); window.addEventListener("offline", update);
    readPendingDrafts().then(setPending).catch(() => {});
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  useEffect(() => {
    if (!online || !pending.length) return undefined;
    let cancelled = false;
    (async () => {
      const drafts = await readPendingDrafts().catch(() => []);
      for (const draft of drafts) {
        if (cancelled) return;
        setRequests((current) => [draft.request, ...current.filter((item) => item.id !== draft.request.id)]);
        await removePendingDraft(draft.localId).catch(() => {});
      }
      if (!cancelled) { setPending([]); setToast("Connection restored. Your draft is in the coordinator review queue."); }
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [online, pending.length]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const visibleRequests = useMemo(() => requests.filter((item) => {
    const allowed = role !== "volunteer" || item.volunteerId === "vol-1";
    const matches = (item.id+" "+item.need+" "+item.area+" "+item.status).toLowerCase().includes(search.toLowerCase());
    return allowed && matches && (filter === "All requests" || item.status === filter);
  }), [requests,role,search,filter]);
  function patchRequest(id, patch) { setRequests((items) => items.map((item) => item.id === id ? {...item,...patch} : item)); }
  function assign(id, volunteer) {
    patchRequest(id,{assigned:volunteer.name,volunteerId:volunteer.id,status:"Assigned"});
    setPrivateShown(false); setToast("Assigned to "+volunteer.name+". Private task details are now available to the assignee.");
  }
  function confirmReview(request) {
    patchRequest(request.id,{status:"Ready to assign"});
    setToast(request.id+" marked reviewed and ready for assignment.");
  }
  function advance(request) {
    const status = request.status === "Assigned" ? "In progress" : "Resolved";
    patchRequest(request.id,{status}); setToast(request.id+" marked "+status.toLowerCase()+".");
  }
  async function submit(event) {
    event.preventDefault();
    const id = "RL-"+Math.floor(2050+Math.random()*900);
    const request = {
      id,need:form.need,area:form.area.trim(),age:"just now",status:"Needs review",priority:"Review soon",
      signal:form.details.trim()||"Request submitted for human review",people:Number(form.people)||1,
      assigned:null,volunteerId:null,lat:form.pin?.lat??(12.972+(Math.random()-.5)*.025),lng:form.pin?.lng??(77.592+(Math.random()-.5)*.025),
      privateLocation:form.area.trim(),contact:form.contact.trim()||"No callback contact supplied",
    };
    if (!online) {
      try {
        const localId="local-"+Date.now(); await savePendingDraft({localId,request});
        setPending((items)=>[...items,{localId,request}]); setToast("Saved in this browser. It will submit after you reconnect.");
        setForm({need:"Safe drinking water",area:"",people:"1",details:"",contact:"",pin:null});
      } catch { setToast("Offline storage is unavailable in this browser."); }
      return;
    }
    setRequests((items)=>[request,...items]); setSelectedId(id); setPage("requests");
    setRole("coordinator"); setToast("Request submitted to the simulated review queue.");
    setForm({need:"Safe drinking water",area:"",people:"1",details:"",contact:"",pin:null});
  }
  function changePriority(request,value) { patchRequest(request.id,{priority:value}); setToast("Review level updated by the coordinator."); }

  return <div className="app">
    <div className="demo-strip"><span className="demo-dot"/><strong>SIMULATION</strong><span>Sample requests and resources only · Not an emergency service</span><a href="#safety">Safety & privacy</a></div>
    <header className="topbar">
      <a className="brand" href="#" onClick={(e)=>{e.preventDefault();setPage("overview");setRole("coordinator");}}><span className="brand-mark">R<i/></span><span className="brand-copy"><b>ReliefLink</b><small>Community response</small></span></a>
      <div className="topbar-center"><span className={"connection-pill "+(online?"is-online":"is-offline")}><i/> {online?"Connected":"Offline"}</span>{pending.length>0&&<span className="sync-count">{pending.length} draft{pending.length===1?"":"s"} waiting</span>}</div>
      <label className="role-picker"><span>Viewing as</span><select value={role} onChange={(e)=>{setRole(e.target.value);setPrivateShown(false);if(e.target.value==="volunteer")setSelectedId("RL-2047");}}><option value="coordinator">Coordinator</option><option value="volunteer">Volunteer · Maya</option><option value="resident">Resident</option></select></label>
      <button className="avatar-button" aria-label="Demo coordinator account">JD</button>
    </header>
    <div className="workspace">
      {!resident&&<aside className="sidebar"><div className="sidebar-label">WORKSPACE</div><nav aria-label="Main navigation">
        {NAV.map((item)=><button key={item.id} className={"nav-link "+(page===item.id?"active":"")} onClick={()=>setPage(item.id)}><Icon>{item.icon}</Icon><span>{item.label}</span>{item.id==="requests"&&reviewCount>0&&<b className="nav-count">{reviewCount}</b>}</button>)}
      </nav><div className="sidebar-divider"/><div className="scenario-card"><span className="scenario-icon">⌁</span><div><b>Flood response</b><small>Riverbend exercise</small></div><span className="scenario-live"><i/> ACTIVE</span></div>
        <div className="sidebar-bottom"><div className="privacy-stamp"><span>♧</span><span><b>Privacy first</b><small>Locations are restricted</small></span></div><div className="user-mini"><div className="avatar-small">JD</div><span><b>Jordan Davis</b><small>Exercise coordinator</small></span><span className="more">···</span></div></div></aside>}
      <main className={"main-content "+(resident?"resident-content":"")}>
        {resident?<ResidentForm form={form} setForm={setForm} submit={submit} online={online} pending={pending.length}/>:
          <><div className="page-heading"><div><div className="eyebrow"><i/> RIVERBEND FLOOD EXERCISE</div><h1>{page==="overview"?"Response overview":page==="requests"?"Help requests":page==="resources"?"Resource inventory":"Volunteer team"}</h1><p className="page-subtitle">A shared view of the work in this simulated response.</p></div>
            <div className="heading-actions"><button className="button button-quiet" onClick={()=>setRole("resident")}><Icon>＋</Icon> Request help</button><button className="button button-primary" onClick={()=>setPage("requests")}><Icon>⌖</Icon> Review queue <b className="button-count">{reviewCount}</b></button></div></div>
            {page==="overview"&&<Overview requests={requests} openCount={openCount} reviewCount={reviewCount} online={online} pending={pending.length} openRequest={(id)=>{setSelectedId(id);setPage("requests");}} setPage={setPage}/>}
            {page==="requests"&&<RequestWorkspace requests={visibleRequests} selected={selected} role={role} search={search} setSearch={setSearch} filter={filter} setFilter={setFilter} setSelectedId={(id)=>{setSelectedId(id);setPrivateShown(false);}} privateShown={privateShown} setPrivateShown={setPrivateShown} changePriority={changePriority} confirmReview={confirmReview} assign={assign} advance={advance} onRequestHelp={()=>setRole("resident")}/>}
            {page==="resources"&&<ResourcesPage/>}{page==="volunteers"&&<VolunteersPage requests={requests}/>}</>}
        <footer className="footer-note" id="safety"><span>ⓘ</span><p><b>Exercise data only.</b> Street tiles show geography, not flood conditions. Pins are approximate. For a real emergency, contact local emergency services.</p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Map attribution</a></footer>
      </main>
    </div>
    {toast&&<div className="toast" role="status"><span>✓</span>{toast}</div>}
  </div>;
}

function ResidentForm({form,setForm,submit,online,pending}) {
  const [mapOpen,setMapOpen]=useState(false);
  const set=(key,value)=>setForm({...form,[key]:value});
  return <div className="resident-page"><div className="resident-heading"><div className="eyebrow"><i/> RIVERBEND FLOOD EXERCISE</div><h1>Ask your community for help</h1><p>This is a practice prototype. Requests are reviewed by a person before anyone is assigned.</p></div>
    <form className="help-form" onSubmit={submit}>
      <div className="form-step"><span>01</span><div><b>What do you need?</b><small>Choose the closest match. Add context only if useful.</small></div></div>
      <label className="field-label" htmlFor="need">Type of help</label><select id="need" value={form.need} onChange={(e)=>set("need",e.target.value)}><option>Safe drinking water</option><option>Food</option><option>Evacuation support</option><option>Shelter</option><option>Medical help requested</option><option>Other essentials</option></select>
      <label className="field-label" htmlFor="details">What would help? <span>Optional</span></label><textarea id="details" rows="3" maxLength="300" placeholder="Share only what a coordinator needs to understand." value={form.details} onChange={(e)=>set("details",e.target.value)}/>
      <div className="form-step second"><span>02</span><div><b>Where can someone meet you?</b><small>Your exact address is not shown on the map.</small></div></div>
      <label className="field-label" htmlFor="area">Area or nearby landmark <span>Shared privately</span></label><div className="input-with-icon"><Icon>⌖</Icon><input id="area" required maxLength="140" placeholder="For example, Eastbank community hall" value={form.area} onChange={(e)=>set("area",e.target.value)}/></div>
      <div className="location-hint"><Icon>◉</Icon><span>Only an approximate area appears on the map. Share a precise meeting point only if safe.</span></div>
      <button type="button" className="map-pick-toggle" onClick={()=>setMapOpen(!mapOpen)}>{mapOpen?"Hide map":"Choose approximate point on map"} <span>{form.pin?"Point selected · about 1 km area":"Optional"}　{mapOpen?"⌃":"⌄"}</span></button>
      {mapOpen&&<div className="form-map-wrap"><MapContainer center={[12.974,77.591]} zoom={14} scrollWheelZoom={false} className="form-map"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><ApproximatePin onPick={(point)=>set("pin",point)}/>{form.pin&&<CircleMarker center={[form.pin.lat,form.pin.lng]} radius={9} pathOptions={{color:"#fff",weight:3,fillColor:"#e47f60",fillOpacity:1}}><Tooltip>Approximate point</Tooltip></CircleMarker>}</MapContainer><div className="form-map-note">Tap the training map to choose an approximate area. The saved point is rounded to about 1 km; the map shows real streets but no flood information.</div></div>}
      <div className="form-grid"><div><label className="field-label" htmlFor="people">People needing support</label><input id="people" type="number" min="1" max="20" value={form.people} onChange={(e)=>set("people",e.target.value)}/></div><div><label className="field-label" htmlFor="contact">Safe contact method <span>Optional</span></label><input id="contact" maxLength="100" placeholder="Phone or trusted contact" value={form.contact} onChange={(e)=>set("contact",e.target.value)}/></div></div>
      <div className="privacy-callout"><span>♧</span><p><b>Share only what is needed.</b> Contact details are for the coordinator and assigned helper.</p></div>
      <button className="button button-primary submit-help" type="submit"><Icon>↗</Icon>{online?"Send request for review":"Save and send when connected"}</button><p className="form-disclaimer">Not monitored as an emergency line. For immediate danger, contact local emergency services.</p>
      {!online&&<div className="offline-banner">◌ Offline — draft stays on this device until connection returns. Waiting drafts: {pending}</div>}
    </form></div>;
}
function ApproximatePin({onPick}) {
  useMapEvents({click:(event)=>onPick({lat:Math.round(event.latlng.lat*100)/100,lng:Math.round(event.latlng.lng*100)/100})});
  return null;
}

function Overview({requests,openCount,reviewCount,online,pending,openRequest,setPage}) {
  const open=requests.filter((item)=>item.status!=="Resolved");
  return <div className="overview-grid"><section className="metric-row">
    <Metric label="Open requests" value={openCount} foot="Across the exercise area" icon="◎" tone="teal"/><Metric label="Needs human review" value={reviewCount} foot="No automatic priority decisions" icon="◷" tone="orange"/><Metric label="Resources tracked" value="3" foot="Sample inventory only" icon="◈" tone="purple"/><Metric label="Volunteers available" value="1" foot="In this simulated shift" icon="♧" tone="blue"/>
  </section><section className="panel map-panel"><div className="panel-header"><div><div className="section-kicker">SITUATION MAP <span className="mini-sim">SIMULATED</span></div><h2>Riverbend response area</h2></div><button className="text-button" onClick={()=>setPage("requests")}>Open requests ↗</button></div>
    <div className="map-legend"><span><i className="legend-request"/> Help requests</span><span><i className="legend-resource"/> Resource hubs</span><span><i className="legend-you"/> Approximate pins</span></div>
    <div className="map-wrap"><MapContainer center={[12.974,77.591]} zoom={14} scrollWheelZoom={false} zoomControl={false} className="leaflet-map"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
      {open.map((item,index)=><CircleMarker key={item.id} center={[item.lat,item.lng]} radius={index===0?10:8} pathOptions={{color:"#fff",weight:3,fillColor:index===0?"#e77d5c":"#507f79",fillOpacity:1}} eventHandlers={{click:()=>openRequest(item.id)}}><Tooltip>{item.id} · simulated, approximate</Tooltip></CircleMarker>)}
      {RESOURCES.map((item)=><CircleMarker key={item.id} center={[item.lat,item.lng]} radius={6} pathOptions={{color:"#fff",weight:2,fillColor:"#b08b53",fillOpacity:1}}><Tooltip>{item.name} · sample hub</Tooltip></CircleMarker>)}</MapContainer>
      <div className="map-label"><span className="map-pin-dot"/><span><b>Request pins are approximate</b><small>Training data · no live incident feed</small></span></div></div>
    <div className="map-caption"><span>OpenStreetMap base · real street geography</span><span>Sample pins are fictional and offset</span></div>
  </section><section className="panel queue-panel"><div className="panel-header queue-header"><div><div className="section-kicker">COORDINATOR QUEUE</div><h2>Requests to review</h2></div><button className="circle-action" onClick={()=>setPage("requests")}>↗</button></div>
    <div className="queue-list">{open.slice(0,3).map((item)=><button className="queue-item" key={item.id} onClick={()=>openRequest(item.id)}><span className={"queue-priority "+(item.priority.includes("Urgent")?"urgent":"")}>{item.priority.includes("Urgent")?"!":"↗"}</span><span className="queue-copy"><b>{item.need}</b><small>{item.area} · {item.age}</small></span><span className={"status-chip "+statusClass(item.status)}>{item.status}</span></button>)}</div>
    <div className="human-review-note"><span>☝</span><p><b>People set the priority.</b> Signals are context for a coordinator, never an automatic decision.</p></div><button className="queue-bottom-link" onClick={()=>setPage("requests")}>View all requests <span>→</span></button>
  </section><section className="panel readiness-panel"><div className="readiness-icon">↗</div><div className="readiness-copy"><div className="section-kicker">COORDINATION STATUS</div><h2>{online?"You’re connected":"You’re offline"}</h2><p>{pending?pending+" request draft waiting to sync.":"Offline drafts wait on this device, then submit after reconnection."}</p></div><div className={"readiness-pill "+(online?"green":"amber")}><i/>{online?"SYNC READY":"DRAFTS SAVED"}</div></section>
    <section className="panel resource-strip"><div className="resource-strip-heading"><div className="section-kicker">SAMPLE INVENTORY</div><button className="text-button" onClick={()=>setPage("resources")}>See inventory ↗</button></div><div className="resource-mini-grid">{RESOURCES.map((item)=><div className="resource-mini" key={item.id}><div className={"resource-icon "+item.tone}>{item.marker}</div><span><b>{item.amount}</b><small>{item.name}</small></span></div>)}</div></section></div>;
}
function Metric({label,value,foot,icon,tone}) { return <div className="metric-card"><div className={"metric-icon "+tone}>{icon}</div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-foot">{foot}</div><span className="metric-spark">↗</span></div>; }

function RequestWorkspace({requests,selected,role,search,setSearch,filter,setFilter,setSelectedId,privateShown,setPrivateShown,changePriority,confirmReview,assign,advance,onRequestHelp}) {
  return <div className="request-layout"><section className="panel request-list-panel"><div className="request-list-top"><div className="list-tabs">{["All requests","Needs review","Assigned"].map((item)=><button key={item} className={filter===item?"selected":""} onClick={()=>setFilter(item)}>{item}</button>)}</div><label className="search-box"><Icon>⌕</Icon><input aria-label="Search requests" placeholder="Search" value={search} onChange={(e)=>setSearch(e.target.value)}/><kbd>/</kbd></label></div>
    <div className="request-list">{requests.length===0&&<div className="empty-state">No requests in this view.</div>}{requests.map((item)=><button key={item.id} className={"request-row "+(selected?.id===item.id?"current":"")} onClick={()=>setSelectedId(item.id)}><span className={"request-mark "+(item.priority.includes("Urgent")?"mark-urgent":"")}>{item.need.toLowerCase().includes("water")?"≈":item.need.toLowerCase().includes("evacuation")?"↗":"＋"}</span><span className="request-row-main"><span className="request-row-title"><b>{item.need}</b><span className={"status-chip "+statusClass(item.status)}>{item.status}</span></span><span className="request-row-meta">{item.area} · {item.people} people · {item.age}</span><span className="request-row-bottom"><span className="tiny-priority">{item.priority}</span>{item.assigned&&<span className="assigned-mini">◉ {item.assigned}</span>}</span></span><span className="row-chevron">›</span></button>)}</div>
    <div className="list-footer"><span>{requests.length} sample requests</span><span>Refresh is simulated</span></div></section>
    {selected?<RequestDetail key={selected.id} request={selected} role={role} privateShown={privateShown} setPrivateShown={setPrivateShown} changePriority={changePriority} confirmReview={confirmReview} assign={assign} advance={advance} onRequestHelp={onRequestHelp}/>:<div className="panel detail-empty">Select a request to review details.</div>}</div>;
}
function RequestDetail({request,role,privateShown,setPrivateShown,changePriority,confirmReview,assign,advance,onRequestHelp}) {
  const coordinator=role==="coordinator";
  const canSee=coordinator||(role==="volunteer"&&request.volunteerId==="vol-1");
  return <section className="panel detail-panel"><div className="detail-topline"><span className="section-kicker">REQUEST DETAILS <span className="mini-sim">SIMULATED</span></span><button className="dots-button" aria-label="More request actions">···</button></div>
    <div className="detail-title-row"><div className={"detail-mark "+(request.priority.includes("Urgent")?"mark-urgent":"")}>⌖</div><div><h2>{request.need}</h2><span className="detail-id">{request.id} · received {request.age}</span></div></div>
    <div className="detail-status-line"><span className={"status-chip "+statusClass(request.status)}>{request.status}</span><span className="detail-assignee">{request.assigned?"◉ "+request.assigned:"Unassigned"}</span></div><div className="detail-rule"/>
    <div className="detail-section-title">Human review <span className="human-badge">DECISION BY COORDINATOR</span></div><div className="review-rationale"><span className="rationale-icon">↗</span><div><b>Context to consider</b><p>{request.signal}. Confirm details directly before taking action.</p></div></div>
    <div className="priority-setting"><label htmlFor="priority">Review order</label>{coordinator?<select id="priority" value={request.priority} onChange={(e)=>changePriority(request,e.target.value)}><option>Urgent review</option><option>Review soon</option><option>Routine review</option><option>Coordinator reviewed</option></select>:<span>{request.priority}</span>}</div>
    <div className="detail-fields"><div className="detail-field"><span className="field-icon">⌖</span><div><small>Approximate area</small><b>{request.area}</b></div></div><div className="detail-field"><span className="field-icon">♧</span><div><small>People reported</small><b>{request.people} {request.people===1?"person":"people"}</b></div></div><div className="detail-field"><span className="field-icon">◉</span><div><small>Private location & contact</small>{canSee&&privateShown?<><b>{request.privateLocation}</b><small className="private-contact">Contact: {request.contact}</small></>:<><b className="redacted">Restricted private details</b><small>Available only to the coordinator and assigned helper.</small></>}</div></div></div>
    {canSee&&<button className="reveal-button" onClick={()=>setPrivateShown(!privateShown)}>{privateShown?"Hide private details":"Reveal private details"} <span>{privateShown?"⌃":"⌄"}</span></button>}
    {!canSee&&<div className="locked-note">▣ Exact location and contact stay hidden until this task is assigned to you.</div>}
    {coordinator&&!request.assigned&&request.status==="Ready to assign"&&<div className="assignment-box"><div className="assignment-heading"><b>Assign a volunteer</b><small>Private task details open after assignment.</small></div>{VOLUNTEERS.map((volunteer)=><button className="volunteer-option" key={volunteer.id} onClick={()=>assign(request.id,volunteer)}><span className={"avatar-small "+volunteer.color}>{volunteer.initials}</span><span><b>{volunteer.name}</b><small>{volunteer.status} · {volunteer.area}</small></span><span className="assign-arrow">→</span></button>)}</div>}
    {coordinator&&request.status==="Needs review"&&<button className="button button-primary detail-action" onClick={()=>confirmReview(request)}>Confirm review · ready to assign <span>→</span></button>}
    {coordinator&&request.assigned&&request.status!=="Resolved"&&<button className="button button-primary detail-action" onClick={()=>advance(request)}>{request.status==="Assigned"?"Mark in progress":"Mark as completed"} <span>→</span></button>}
    {role==="volunteer"&&request.volunteerId==="vol-1"&&request.status!=="Resolved"&&<button className="button button-primary detail-action" onClick={()=>advance(request)}>{request.status==="Assigned"?"Mark in progress":"Mark as completed"} <span>→</span></button>}
    {role==="resident"&&<button className="button button-primary detail-action" onClick={onRequestHelp}>Submit another request <span>→</span></button>}<p className="detail-safety">Do not use for medical triage or life-safety decisions.</p></section>;
}

function ResourcesPage() { return <div className="panel table-panel"><div className="panel-header"><div><div className="section-kicker">SAMPLE STOCK ONLY</div><h2>Resource inventory</h2></div><span className="mini-sim">SIMULATED</span></div><p className="table-intro">Availability, quantities, and hubs are fictional exercise data. Confirm stock before assigning.</p><div className="resource-cards">{RESOURCES.map((item)=><article className="resource-card" key={item.id}><div className={"resource-icon large "+item.tone}>{item.marker}</div><div className="resource-card-top"><span>{item.id}</span><span className="stock-dot">● In stock</span></div><h3>{item.name}</h3><div className="resource-amount">{item.amount}</div><div className="resource-location">⌖ {item.place}</div><button className="button button-outline" onClick={(e)=>{e.currentTarget.textContent="Sample quantity confirmed";}}>Confirm sample quantity</button></article>)}</div><div className="inventory-note">ⓘ Inventory is manually maintained in a live deployment; no real stock is tracked here.</div></div>; }
function VolunteersPage({requests}) { return <div className="panel table-panel"><div className="panel-header"><div><div className="section-kicker">EXERCISE ROSTER</div><h2>Volunteer team</h2></div><span className="mini-sim">SIMULATED</span></div><p className="table-intro">Names and availability are fictional demonstration data.</p><div className="volunteer-table">{VOLUNTEERS.map((volunteer)=>{const count=requests.filter((item)=>item.volunteerId===volunteer.id&&item.status!=="Resolved").length;return <div className="volunteer-table-row" key={volunteer.id}><span className={"avatar-small "+volunteer.color}>{volunteer.initials}</span><span className="volunteer-name"><b>{volunteer.name}</b><small>{volunteer.area} zone</small></span><span className={"readiness-pill "+(count?"amber":"green")}><i/>{count?"ON ASSIGNMENT":"AVAILABLE"}</span><span className="task-count">{count} active task{count===1?"":"s"}</span><button className="text-button">View →</button></div>;})}</div><div className="inventory-note">♧ Assign within capacity and local safety guidance. Volunteers do not make medical decisions through this tool.</div></div>; }
function statusClass(status) { return status==="Needs review"?"status-review":status==="Ready to assign"?"status-ready":status==="Assigned"?"status-assigned":status==="In progress"?"status-progress":status==="Resolved"?"status-resolved":"status-review"; }
