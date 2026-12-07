const names = {
  ANA:"Anaheim Ducks", BOS:"Boston Bruins", BUF:"Buffalo Sabres", CAR:"Carolina Hurricanes",
  CBJ:"Columbus Blue Jackets", CGY:"Calgary Flames", CHI:"Chicago Blackhawks", COL:"Colorado Avalanche",
  DAL:"Dallas Stars", DET:"Detroit Red Wings", EDM:"Edmonton Oilers", FLA:"Florida Panthers",
  LAK:"Los Angeles Kings", MIN:"Minnesota Wild", MTL:"Montréal Canadiens", NJD:"New Jersey Devils",
  NSH:"Nashville Predators", NYI:"New York Islanders", NYR:"New York Rangers", OTT:"Ottawa Senators",
  PHI:"Philadelphia Flyers", PIT:"Pittsburgh Penguins", SEA:"Seattle Kraken", SJS:"San Jose Sharks",
  STL:"St. Louis Blues", TBL:"Tampa Bay Lightning", TOR:"Toronto Maple Leafs", UTA:"Utah Mammoth",
  VAN:"Vancouver Canucks", VGK:"Vegas Golden Knights", WPG:"Winnipeg Jets", WSH:"Washington Capitals"
};
const byId = id => document.getElementById(id);
const teamName = code => names[code] || code;
const fixed = digits => number => number.toFixed(digits);
const percent = number => Math.round(number * 100) + "%";
const signed = n => (n > 0 ? "+" : "") + n.toFixed(2);
const eastern = (value, options) => new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York", ...options}).format(new Date(value));
const day = iso => eastern(iso + "T12:00:00Z", {month:"short", day:"numeric", year:"numeric"});
function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function race(rows) {
  const top = [...rows].sort((a,b) => b.projected_points - a.projected_points).slice(0,5);
  const low = Math.floor(Math.min(...top.map(t => t.p10)) / 5) * 5;
  const high = Math.max(low + 10, Math.ceil(Math.max(...top.map(t => t.p90)) / 5) * 5);
  const position = n => 100 * (n - low) / (high - low) + "%";
  const graph = byId("race");
  const axis = el("div", undefined, "axis");
  const ticks = el("div", undefined, "ticks");
  [low,(low+high)/2,high].forEach(n => ticks.append(el("span",n)));
  axis.append(el("span"),ticks);
  graph.append(axis);
  for (const r of top) {
    const row = el("div", undefined, "race-row");
    const track = el("div", undefined, "track");
    const band = el("i", undefined, "band"), dot = el("i", undefined, "dot");
    band.style.left = position(r.p10);
    band.style.width = 100 * (r.p90-r.p10)/(high-low) + "%";
    dot.style.left = position(r.projected_points);
    track.append(band,dot);
    track.setAttribute("role","img");
    track.setAttribute("aria-label", r.p10 + " to " + r.p90 + " points");
    row.append(el("b",r.team),track,el("strong",r.projected_points.toFixed(1)));
    graph.append(row);
  }
}

function matchups(games) {
  const picker = byId("game-day"), box = byId("matchups");
  const future = games.filter(g => Date.parse(g.start_utc) > Date.now())
    .sort((a,b) => Date.parse(a.start_utc) - Date.parse(b.start_utc));
  const dates = [...new Set(future.map(g => g.date))].slice(0,7);
  if (!dates.length) {
    byId("day-label").hidden = true;
    box.append(el("p","No upcoming regular-season games in this forecast.","empty"));
    return;
  }
  for (const d of dates) picker.add(new Option(day(d), d));
  function render() {
    box.replaceChildren();
    for (const g of future.filter(g => g.date === picker.value)) {
      const card = el("article",undefined,"match");
      card.setAttribute("aria-label", teamName(g.away) + " at " + teamName(g.home));
      const time = eastern(g.start_utc,{hour:"numeric",minute:"2-digit"});
      card.append(el("p",time + " ET","faceoff"));
      const away = Math.round(100 * (g.away_ot + g.away_reg));
      for (const [team,prob,venue] of [[g.away,away,"Away"],[g.home,100-away,"Home"]]) {
        const row = el("div",undefined,"side" + (prob > 50 ? " fav" : ""));
        const label = el("span",teamName(team));
        label.append(el("small",venue,"venue"));
        row.append(label,el("span",prob + "%","prob"));
        card.append(row);
      }
      const bar = el("div",undefined,"bar"), part = el("i");
      bar.setAttribute("aria-hidden","true");
      part.style.width = away + "%";
      bar.append(part);
      card.append(bar);
      box.append(card);
    }
  }
  picker.addEventListener("change",render);
  render();
}

function table(id, rows, columns, initial) {
  const container = byId(id+"-table");
  const grid = el("table"), head = grid.createTHead().insertRow(), body = grid.createTBody();
  grid.setAttribute("aria-label",byId(id).querySelector("h2").textContent);
  grid.id = id+"-rows";
  const more = el("button",undefined,"more");
  more.setAttribute("aria-controls",grid.id);
  let key = initial, asc = false, expanded = false;
  for (const [field,label,,ascending] of columns) {
    const th = el("th"), btn = el("button",label);
    th.scope = "col";
    btn.title = "Sort by " + label;
    btn.addEventListener("click",() => {
      asc = field === key ? !asc : Boolean(ascending);
      key = field;
      render();
    });
    th.append(btn);
    head.append(th);
  }
  function render() {
    columns.forEach(([field],i) => {
      const th = head.cells[i];
      if (field === key) th.setAttribute("aria-sort",asc ? "ascending" : "descending");
      else th.removeAttribute("aria-sort");
    });
    const sorted = [...rows].sort((a,b) => {
      const left = key === "team" ? teamName(a.team) : a[key];
      const right = key === "team" ? teamName(b.team) : b[key];
      const diff = typeof left === "string" ? left.localeCompare(right) : left-right;
      return (asc ? diff : -diff) || a.team.localeCompare(b.team);
    });
    body.replaceChildren();
    for (const r of expanded ? sorted : sorted.slice(0,8)) {
      const tr = body.insertRow();
      for (const [field,,format] of columns) tr.insertCell().textContent = format ? format(r[field]) : r[field];
    }
    more.textContent = expanded ? "Show fewer rows" : "Show all " + rows.length + (id === "goalies" ? " goalie entries" : " teams");
    more.setAttribute("aria-expanded",String(expanded));
  }
  more.addEventListener("click",()=>{expanded = !expanded; render();});
  container.append(grid);
  container.after(more);
  render();
}

async function json(url) {
  const response = await fetch(url,{cache:"no-cache"});
  if (!response.ok) throw new Error("Forecast request failed");
  return response.json();
}
async function start() {
  const pointer = await json("./data/latest.json");
  if (pointer.schema_version !== 1 || !/^forecast-[0-9a-f]{16}\.json$/.test(pointer.forecast)) throw new Error("Unknown snapshot");
  const s = await json("./data/" + pointer.forecast);
  if (s.schema_version !== 1) throw new Error("Unknown forecast version");
  byId("season").textContent = s.season + "–" + String(s.season+1).slice(-2) + " regular season";
  byId("lead-summary").textContent = "Game odds and projected finishes for all 32 teams, based on " +
    s.simulations.toLocaleString("en-US") + " simulations of the season from " + day(s.as_of) + ".";
  const stamp = byId("updated");
  stamp.dateTime = s.updated_at;
  stamp.textContent = eastern(s.updated_at,{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
  byId("method").textContent = "The model learns home advantage and the effects of team strength, goaltending, rest, travel and recent scoring from earlier seasons. Each simulation starts with earned points and plays out the remaining schedule with each team following a possible stretch of stronger or weaker five-on-five play sampled from earlier NHL seasons." +
    (s.latest_result ? " This run includes results through " + day(s.latest_result) + "." : "");
  race(s.standings);
  matchups(s.games);
  const team = ["team","Team",teamName,true];
  table("standings",s.standings,[team,["games_played","Played"],["points","Points"],["projected_points","Projected",fixed(1)],["p10","10th pct.",fixed(0)],["p90","90th pct.",fixed(0)]],"projected_points");
  table("teams",s.teams,[team,["xgf","xG for",fixed(2)],["xga","xG allowed",fixed(2),true],["differential","Net xG",signed]],"differential");
  table("goalies",s.goalies,[["name","Goalie",null,true],["team","Club",null,true],["start_share","Start share",percent],["gsax_per_100","GSAx / 100",signed]],"gsax_per_100");
  byId("report").hidden = false;
  byId("status").hidden = true;
}
start().catch(() => {
  byId("status").textContent = "The forecast could not be loaded. Refresh the page to try again.";
});
