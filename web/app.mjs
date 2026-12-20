import {comparePeriod,exportRows,habitatAt,history,measure,statusOf,statusLabel} from "./model.mjs";
const el = id => document.getElementById(id);
const number = new Intl.NumberFormat("en-CA");
const priceFormat = new Intl.NumberFormat("en-CA",{minimumFractionDigits:2,maximumFractionDigits:2});
// Keep the place label separate from the sample point in the DFO layer.
// Never hard-code the habitat class. Recompute it from the loaded snapshot.
const coasts = {
  digby:{label:[44.52,-65.78],zoom:10,name:"Digby",example:[44.558,-65.901]},
  halifax:{label:[44.64,-63.55],zoom:10,name:"Halifax",example:[44.617,-63.446]},
  fundy:{label:[45.29,-64.22],zoom:9,name:"Minas Basin",example:[45.325,-64.059]},
  south:{label:[44.35,-64.30],zoom:9,name:"Lunenburg",example:[44.261,-64.358]},
  nb:{label:[45.09,-66.94],zoom:9,name:"Passamaquoddy Bay",example:[45.136,-67.021]},
  breton:{label:[46.15,-59.98],zoom:8,name:"Sydney",example:[46.28,-59.698]}
};
const colours = {"Suitable and Validated":"#167a6c","Suitable":"#e6b151","Not Suitable":"#a4b4aa"};
const explanations = {
  "Suitable and Validated":"Suitable habitat within a sector where DFO found historical evidence of harvesting.",
  "Suitable":"DFO modelled suitable seabed and depth here.",
  "Not Suitable":"DFO classed this seabed as unsuitable.",
  "Overlapping classes":"The simplified map cannot resolve this point. Try a spot farther from the boundary.",
};
async function read(file) {
  const response = await fetch("./data/"+file);
  if (!response.ok) throw Error("Snapshot unavailable");
  return response.json();
}
function makeMap(shapes,land) {
  const map = L.map("map",{preferCanvas:true,scrollWheelZoom:false,minZoom:6,maxZoom:11,maxBounds:[[40,-73],[51,-51]],maxBoundsViscosity:.8});
  const extent=[[43.2,-67.4],[46.9,-59.1]];
  map.setView(coasts.halifax.example, coasts.halifax.zoom);
  L.geoJSON(land,{interactive:false,style:{stroke:true,color:"#91a497",weight:1,fillColor:"#f1ecdc",fillOpacity:1}}).addTo(map);
  for(const feature of shapes.features) {
    L.geoJSON(feature,{interactive:false,style:{stroke:false,fillColor:colours[feature.properties.class],fillOpacity:.93}}).addTo(map);
  }
  map.attributionControl.addAttribution('Habitat © Fisheries and Oceans Canada · Land: Natural Earth');
  const labels = L.layerGroup().addTo(map);
  function addLabels(){
    labels.clearLayers();
    for (const {label:pos,name} of Object.values(coasts)) {
      if(map.getZoom()<7 && (name==="Lunenburg"||name==="Digby")) continue;
      L.circleMarker(pos,{radius:2.5,weight:1,color:"#132f29",fillOpacity:1,interactive:false}).bindTooltip(name,{permanent:true,direction:"right",className:"place",offset:[4,0]}).addTo(labels);
    }
  }
  map.on("zoomend",addLabels);addLabels();
  let pin;
  function inspect(pos, place = "") {
    const cls=habitatAt(shapes.features,pos.lng,pos.lat);
    el("inspect").textContent=place+pos.lat.toFixed(3)+"°, "+pos.lng.toFixed(3)+"° · "+(cls?cls+". "+explanations[cls]:"Outside the modelled polygons at this display scale.");
    if(pin) pin.remove();
    pin=L.circleMarker(pos,{radius:6,color:"#211f16",weight:2,fillColor:"#fff",fillOpacity:.2,interactive:false}).addTo(map);
  }
  let lastCoast = "halifax";
  function showCoast() {
    const coast=coasts[el("coast").value];
    if(coast) {
      lastCoast = el("coast").value;
      el("recenter").title = "Return to the " + coast.name + " example";
      map.setView(coast.example,coast.zoom,{animate:false});
      inspect(L.latLng(coast.example),coast.name+" coast example · ");
    } else {
      if(pin){pin.remove();pin=null;}
      map.fitBounds(extent,{animate:false});
      el("inspect").textContent="Select a point to inspect its habitat class.";
    }
  }
  showCoast();
  map.on("click",event=>inspect(event.latlng));
  el("coast").onchange=showCoast;
  el("coast").disabled = el("overview").disabled = el("recenter").disabled = false;
  el("overview").onclick = () => {
    el("coast").value="all";
    showCoast();
  };
  el("recenter").onclick = () => {
    el("coast").value=lastCoast;
    showCoast();
  };
}

function formatted(row,metric) {
  const value = measure(row,metric);
  if (value === null) return statusLabel[statusOf(row,metric)];
  if(metric==="cad") return "$"+number.format(value);
  if(metric==="price") return "$"+priceFormat.format(value)+"/kg";
  return number.format(value)+" kg";
}
function tableRow(values) {
  const row = document.createElement("tr");
  for (const value of values) {
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(cell);
  }
  return row;
}
function downloadHistory(rows, filename) {
  const url = URL.createObjectURL(new Blob([exportRows(rows)], {type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function makeHistory(data) {
  const firstYear = Number(data.firstYear);
  for (const region of [...new Set(data.rows.map(r=>r.region))].sort()) el("region").add(new Option(region,region));
  const requested = new URLSearchParams(location.search).get("region");
  el("region").value = data.rows.some(row => row.region === requested) ? requested : "Nova Scotia";
  let rows, paired;
  function showReading(row, metric, primary) {
    const label = el(primary ? "stat-label" : "peer-label");
    const reading = el(primary ? "stat-value" : "peer-value");
    const extra = el(primary ? "other-measure" : "peer-extra");
    const state = statusOf(row, metric);
    label.textContent = row.region + " · " + row.year + " · " + el("metric").selectedOptions[0].text;
    reading.textContent = formatted(row, metric);
    reading.classList.toggle("no-value", state !== "reported");
    el(primary ? "withheld-note" : "peer-note").hidden = state !== "withheld";
    const fields = {kg:"Weight", cad:"Value", price:"Value per kg"};
    extra.textContent = Object.keys(fields)
      .filter(m => m !== metric && (state === "reported" || statusOf(row, m) !== state))
      .map(m => statusOf(row, m) === "reported" ? formatted(row, m) : fields[m] + " · " + formatted(row, m))
      .join(" · ");
  }
  function compare() {
    const start = Number(el("baseline").value), end = Number(el("year").value), metric = el("metric").value;
    paired = [el("region").value, el("peer").value].map(region => comparePeriod(data.rows, region, metric, start, end));
    showReading(paired[1].rows.at(-1), metric, false);
    el("comparison-period").textContent = el("metric").selectedOptions[0].text + " · " + start + "–" + end;
    el("base-heading").textContent = start;
    el("end-heading").textContent = end;
    el("comparison-results").replaceChildren(...paired.map(series => {
      const delta = series.percent === null ? "Unavailable" : new Intl.NumberFormat("en-CA", {
        style:"percent", maximumFractionDigits:1, signDisplay:"exceptZero"
      }).format(series.percent);
      return tableRow([series.region, formatted(series.rows[0], metric), formatted(series.rows.at(-1), metric),
        delta, series.reported + " of " + series.rows.length]);
    }));
    el("area-one").textContent = paired[0].region;
    el("area-two").textContent = paired[1].region;
    el("paired-years").replaceChildren(...paired[0].rows.map((row, i) =>
      tableRow([row.year, formatted(row, metric), formatted(paired[1].rows[i], metric)])));
  }
  function render() {
    const metric=el("metric").value;
    const chosen=rows.find(r=>String(r.year)===el("year").value);
    showReading(chosen, metric, true);
    el("earlier").disabled = chosen === rows[0];
    el("later").disabled = chosen === rows.at(-1);
    el("chart-heading").textContent = chosen.region + " · " + el("metric").selectedOptions[0].text;
    const max=Math.max(1,...rows.map(row=>measure(row,metric)??0));
    el("chart").replaceChildren(...rows.map((row,index)=>{
      const val=measure(row,metric), state=statusOf(row,metric), btn=document.createElement("button");
      btn.type="button"; btn.className="yearbar "+state+(val===0?" zero":"");
      btn.setAttribute("aria-label",row.year+" · "+formatted(row,metric));btn.title=btn.getAttribute("aria-label");
      btn.setAttribute("aria-pressed",String(row.year===chosen.year));
      const bar=document.createElement("span");bar.style.setProperty("--height",(val??0)/max*100+"%");btn.append(bar);
      btn.tabIndex = row.year === chosen.year ? 0 : -1;
      btn.onclick = () => selectYear(index, true);
      btn.onkeydown = event => {
        const target = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:rows.length-1}[event.key];
        if (!Number.isInteger(target) || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        selectYear(target, true);
      };
      return btn;
    }));
    const baseline = Math.min(Number(el("baseline").value) || firstYear, chosen.year);
    el("baseline").replaceChildren(...Array.from({length: chosen.year - firstYear + 1}, (_, i) =>
      new Option(firstYear + i, firstYear + i)));
    el("baseline").value = baseline;
    compare();
    el("first").textContent=rows[0].year;el("last").textContent=rows.at(-1).year;
  }
  function selectYear(index, focusChart = false) {
    if (!rows[index]) return;
    el("year").selectedIndex = index;
    render();
    if (focusChart) el("chart").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
  el("earlier").onclick = () => selectYear(el("year").selectedIndex - 1);
  el("later").onclick = () => selectYear(el("year").selectedIndex + 1);
  function regionChanged(preferredPeer) {
    rows=history(data.rows,el("region").value);
    const priorPeer = preferredPeer || el("peer").value || "New Brunswick";
    const peers = [...el("region").options].map(option => option.value).filter(value => value !== el("region").value);
    el("peer").replaceChildren(...peers.map(value => new Option(value, value)));
    el("peer").value = peers.includes(priorPeer) ? priorPeer : peers.includes("Nova Scotia") ? "Nova Scotia" : peers[0];
    const prior=Number(el("year").value);
    el("year").replaceChildren(...rows.map(r=>new Option(r.year,r.year)));
    el("year").value=rows.some(r=>r.year===prior)?prior:rows.at(-1).year;
    el("history").replaceChildren(...[...rows].reverse().map(row=>{
      const tr=document.createElement("tr");
      const dollar=measure(row,"price");
      for(const v of [row.year,row.kg===null?formatted(row,"kg"):number.format(row.kg),row.cad===null?formatted(row,"cad"):number.format(row.cad),dollar===null?formatted(row,"price"):priceFormat.format(dollar)]){
        const cell=document.createElement("td");cell.textContent=v;tr.append(cell);
      }
      return tr;
    }));
    render();
  }
  el("swap").disabled = false;
  el("swap").onclick = () => {
    const previous = el("region").value;
    el("region").value = el("peer").value;
    regionChanged(previous);
  };
  el("region").onchange = () => regionChanged();
  el("year").onchange = render;
  el("metric").onchange = render;
  el("peer").onchange = compare;
  el("baseline").onchange = compare;
  el("paired-download").onclick = () => downloadHistory(paired.flatMap(series => series.rows),
    "clam-comparison-" + el("baseline").value + "-" + el("year").value + ".csv");
  el("csv").onclick = () => downloadHistory(rows, "clam-landings-" + el("region").value.toLowerCase().replaceAll(" ", "-") + ".csv");
  regionChanged();
}
function makeArchive(data) {
  const county=el("county");
  for(const name of Object.keys(data.counties)) county.add(new Option(name,name));
  county.value = "Halifax County";
  function display() {
    el("districts").replaceChildren(...data.counties[county.value].map(([name,sourceRow,...figures])=>{
      const tr=document.createElement("tr");
      for(const value of [sourceRow,name,...figures]){
        const td=document.createElement("td");
        td.textContent=typeof value==="number"?number.format(value):value??"—";
        tr.append(td);
      }
      return tr;
    }));
  }
  county.onchange=display;display();
}
const result=await Promise.allSettled([
  read("districts-1931.json").then(makeArchive),
  Promise.all([read("habitat.json"),read("land.json")]).then(([shapes,land])=>makeMap(shapes,land)),
  read("records.json").then(data=>{
    makeHistory(data);
    el("retrieved").textContent="Data retrieved "+data.retrieved+" · Landings cover "+data.firstYear+"–"+data.lastYear+".";
    el("status").textContent="Data retrieved "+data.retrieved+" · "+data.rows.length+" landings records · "+data.firstYear+"–"+data.lastYear;
  })
]);
if(result[1].status==="rejected") {
  el("inspect").textContent="The habitat map could not load. Reload the page or follow the DFO habitat model link under Sources.";
}
if(result.some(x=>x.status==="rejected")) el("status").textContent+=" · A section could not load. Reload or use the source links.";
