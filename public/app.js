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

const divisions = {
  Atlantic: "BOS BUF DET FLA MTL OTT TBL TOR",
  Metropolitan: "CAR CBJ NJD NYI NYR PHI PIT WSH",
  Central: "CHI COL DAL MIN NSH STL UTA WPG",
  Pacific: "ANA CGY EDM LAK SEA SJS VAN VGK"
};
const conferences = {
  "Eastern Conference": ["Atlantic", "Metropolitan"],
  "Western Conference": ["Central", "Pacific"]
};
const columnHelp = {
  team: "The NHL team. For goalies, this is the club the rating row refers to.",
  name: "The goalie’s name.",
  games_played: "Regular-season games completed.",
  points: "Standings points earned so far. A win earns two points and an overtime or shootout loss earns one.",
  projected_points: "Average final points across all our season simulations.",
  p10: "About one in ten simulations finish at or below this number.",
  p90: "About one in ten simulations finish at or above this number.",
  xgf: "Expected goals the team creates per game at five-on-five. Expected goals estimate chance quality.",
  xga: "Expected goals the team gives up per game at five-on-five. Lower is better.",
  differential: "Expected goals for minus expected goals allowed per game.",
  start_share: "The estimated share of the club’s starts for this goalie, based on recent usage.",
  gsax_per_100: "Goals saved above expected per 100 unblocked attempts. Positive means fewer goals allowed than the chances would suggest."
};

function table(id, rows, columns, initial) {
  const container = byId(id+"-table");
  const grid = el("table"), head = grid.createTHead().insertRow(), body = grid.createTBody();
  grid.setAttribute("aria-label",byId(id).querySelector("h2").textContent);
  grid.id = id+"-rows";
  const scope = id === "standings" ? byId("standings-scope") : null;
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
    const help = el("span",columnHelp[field],"column-help");
    help.id = id + "-help-" + field;
    btn.setAttribute("aria-describedby",help.id);
    th.append(btn,help);
    head.append(th);
  }
  function render() {
    columns.forEach(([field],i) => {
      const th = head.cells[i];
      if (field === key) th.setAttribute("aria-sort",asc ? "ascending" : "descending");
      else th.removeAttribute("aria-sort");
    });
    const selection = scope?.value;
    const allowed = selection ? (conferences[selection] || [selection])
      .flatMap(division => divisions[division].split(" ")) : null;
    const sorted = rows.filter(row => !allowed || allowed.includes(row.team)).sort((a,b) => {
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
    more.hidden = sorted.length <= 8;
    more.textContent = expanded ? "Show fewer rows" : "Show all " + sorted.length + (id === "goalies" ? " goalie entries" : " teams");
    more.setAttribute("aria-expanded",String(expanded));
  }
  more.addEventListener("click",()=>{expanded = !expanded; render();});
  scope?.addEventListener("change",()=>{expanded = false; render();});
  container.append(grid);
  container.after(more);
  render();
}

async function json(url) {
  const response = await fetch(url,{cache:"no-cache"});
  if (!response.ok) throw new Error("Forecast request failed");
  return response.json();
}
async function pastGames() {
  const box = byId("results-games"), picker = byId("results-day");
  try {
    const games = await json("./data/game-history.json");
    const dates = [...new Set(games.map(game => game.date))];
    if (!dates.length) {
      box.textContent = "No final scores yet.";
      return;
    }
    byId("results-label").hidden = false;
    for (const date of dates) picker.add(new Option(day(date), date));
    function render() {
      box.replaceChildren();
      for (const game of games.filter(game => game.date === picker.value)) {
        const card = el("article", undefined, "match");
        const status = {OT: "Final / OT", SO: "Final / SO"}[game.period] || "Final";
        card.append(el("p", status, "faceoff"));
        const home = game.p_home == null ? null : Math.round(100 * game.p_home);
        const sides = [[game.away, game.away_score, home == null ? null : 100-home],
                       [game.home, game.home_score, home]];
        for (const [team, score, odds] of sides) {
          const row = el("div", undefined, "side");
          row.append(el("span", teamName(team)), el("strong", score));
          if (odds != null) row.append(el("span", odds + "% pregame", "venue"));
          card.append(row);
        }
        if (home == null) {
          card.append(el("small", "No pregame odds available.", "venue"));
        } else {
          const favorite = game.p_home === 0.5 ? "Even odds" :
            teamName(game.p_home > 0.5 ? game.home : game.away) + " favored";
          const source = game.odds_source === "replay" ? "Historical replay" : "Saved forecast";
          card.append(el("small", source + " · " + favorite, "venue"));
        }
        box.append(card);
      }
    }
    picker.addEventListener("change", render);
    render();
  } catch {
    box.textContent = "Past games are temporarily unavailable.";
  }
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
  byId("method").textContent = "We look at how teams and goalies have played recently, then play out the rest of the season thousands of times. Each run starts with the points teams have already earned and allows for hot and cold stretches." +
    (s.latest_result ? " This run includes results through " + day(s.latest_result) + "." : "");
  race(s.standings);
  matchups(s.games);
  pastGames();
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
