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
const shortNames = {
  ANA:"Anaheim", BOS:"Boston", BUF:"Buffalo", CAR:"Carolina", CBJ:"Columbus", CGY:"Calgary",
  CHI:"Chicago", COL:"Colorado", DAL:"Dallas", DET:"Detroit", EDM:"Edmonton", FLA:"Florida",
  LAK:"Los Angeles", MIN:"Minnesota", MTL:"Montréal", NJD:"New Jersey", NSH:"Nashville",
  NYI:"Islanders", NYR:"Rangers", OTT:"Ottawa", PHI:"Philadelphia", PIT:"Pittsburgh", SEA:"Seattle",
  SJS:"San Jose", STL:"St. Louis", TBL:"Tampa Bay", TOR:"Toronto", UTA:"Utah", VAN:"Vancouver",
  VGK:"Vegas", WPG:"Winnipeg", WSH:"Washington"
};
const fixed = digits => number => number.toFixed(digits);
const percent = number => Math.round(number * 100) + "%";
const starterPercent = new Intl.NumberFormat("en", {style:"percent", maximumFractionDigits:1});
const signed = n => (n > 0 ? "+" : "") + n.toFixed(2);
const eastern = (value, options) => new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York", ...options}).format(new Date(value));
const day = iso => eastern(iso + "T12:00:00Z", {month:"short", day:"numeric", year:"numeric"});
function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

let logos = {};
let openMatch;

function teamLabel(code, abbreviation = false) {
  const label = el("span", undefined, "team-label");
  if (logos[code]) {
    const logo = el("img", undefined, "team-logo");
    logo.src = logos[code];
    logo.alt = "";
    logo.width = 22;
    logo.height = 22;
    logo.decoding = "async";
    label.append(logo);
  }
  label.append(el("span", abbreviation ? code : teamName(code)));
  if (abbreviation) label.title = teamName(code);
  return label;
}

function gameCard(away, home, title) {
  const card = el("details", undefined, "match");
  card.name = "forecast-games";
  const heading = el("summary");
  card.setAttribute("aria-label", `${teamName(away)} at ${teamName(home)} · ${title}`);
  heading.append(el("p", title, "faceoff"));
  heading.addEventListener("click", () => {
    if (card.open) {
      if (openMatch === card) openMatch = null;
    } else {
      if (openMatch) openMatch.open = false;
      openMatch = card;
    }
  });
  card.append(heading);
  return {card, heading};
}

function gameSide(team, context, venue) {
  const group = el("div", undefined, "game-team");
  group.append(teamLabel(team));
  if (context?.record) group.append(el("span", `(${context.record.join("-")})`, "team-record"));
  if (venue) group.append(el("span", venue, "venue"));
  return group;
}

function gameDetails(sides, recordDate, projected, lineups) {
  const box = el("div", undefined, "game-details");
  box.append(el("p", `Records and standings entering ${day(recordDate)}`, "game-context-date"));
  for (const {team, info, starter, chances} of sides) {
    const section = el("div", undefined, "game-detail-team");
    const rank = info?.rank ? `#${info.rank} in the ${info.conference === "E" ? "East" : "West"}` :
      info?.record?.some(Boolean) ? "Conference rank unavailable" : "Conference rank not set";
    section.append(teamLabel(team), el("p", rank, "conference-rank"));
    const report = lineups?.teams[team];
    if (projected) {
      if (report) {
        section.append(el("p", "NHL projected starter", "starter-label"),
                       el("p", report.projected_goalie, "starter-name"));
        for (const [label, names] of [["Injured", report.injured], ["Scratched", report.scratched]]) {
          if (names.length) section.append(el("p", label + " · " + names.join(", "), "game-context-date"));
        }
        const source = el("a", "NHL lineup report");
        source.href = report.source;
        section.append(source);
      } else if (chances?.length) {
        section.append(el("p", "Starter estimate from recent rotation", "starter-label"));
        const list = el("ul", undefined, "starter-options");
        for (const goalie of chances) {
          const item = el("li");
          item.append(el("span", goalie.name), el("strong", starterPercent.format(goalie.start_share)));
          list.append(item);
        }
        section.append(list);
      } else {
        section.append(el("p", "Rotation estimate unavailable.", "game-context-date"));
      }
    } else {
      section.append(el("p", "Starting goalie", "starter-label"),
                     el("p", starter || "Starter unavailable", "starter-name"));
    }
    box.append(section);
  }
  if (projected && !lineups) {
    box.append(el("p", "Game-day lineup report pending.", "game-context-date"));
  }
  if (lineups) {
    const checked = eastern(lineups.checked_at, {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
    const details = ["Lineups checked " + checked + " ET"];
    const reports = Object.values(lineups.teams);
    if (reports.some(r => r.skaters_used || r.goalie_used)) {
      const swing = (lineups.change_home * 100).toFixed(1);
      details.push("Home win chance " + (swing > 0 ? "+" : "") + swing + " percentage points from lineup updates");
      if (lineups.special_teams_change_home != null) {
        const special = (lineups.special_teams_change_home * 100).toFixed(1);
        details.push("Special teams " + (special > 0 ? "+" : "") + special + " pp");
      }
    } else {
      details.push("Forecast uses recent team and goalie ratings");
    }
    box.append(el("p", details.join(" · "), "game-context-date"));
  }
  return box;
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
    row.append(teamLabel(r.team, true),track,el("strong",r.projected_points.toFixed(1)));
    graph.append(row);
  }
}

function matchups(games, context, goalies, cutoff) {
  const rotations = {};
  for (const goalie of [...goalies].sort((a, b) => b.start_share - a.start_share)) {
    (rotations[goalie.team] ??= []).push(goalie);
  }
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
      const time = eastern(g.start_utc,{hour:"numeric",minute:"2-digit"});
      const {card, heading} = gameCard(g.away, g.home, time + " ET");
      const away = Math.round(100 * (g.away_ot + g.away_reg));
      for (const [team,prob,venue] of [[g.away,away,"Away"],[g.home,100-away,"Home"]]) {
        const row = el("div",undefined,"side" + (prob > 50 ? " fav" : ""));
        row.append(gameSide(team, context[team], venue), el("span",prob + "%","prob"));
        heading.append(row);
      }
      const bar = el("div",undefined,"bar"), part = el("i");
      bar.setAttribute("aria-hidden","true");
      part.style.width = away + "%";
      bar.append(part);
      heading.append(bar);
      card.append(gameDetails([g.away, g.home].map(team => ({
        team, info: context[team], chances: rotations[team],
      })), cutoff, true, g.lineups));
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
  elo: "Team strength rating updated after each game using results and five-on-five chances. Higher is stronger.",
  p10: "About one in ten simulations finish at or below this number.",
  p90: "About one in ten simulations finish at or above this number.",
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
    if (field === "team") th.classList.add("team-column");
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
    const allowed = names[selection] ? [selection] : selection ? (conferences[selection] || [selection])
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
      for (const [field,,format] of columns) {
        const cell = tr.insertCell();
        if (field === "team") {
          cell.classList.add("team-column");
          cell.append(teamLabel(r.team));
        }
        else cell.textContent = format ? format(r[field]) : r[field];
      }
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
async function pastGames(context) {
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
        const status = {OT: "Final / OT", SO: "Final / SO"}[game.period] || "Final";
        const {card, heading} = gameCard(game.away, game.home, status);
        const gameContext = context[game.id] ?? {};
        const home = game.p_home == null ? null : Math.round(100 * game.p_home);
        const sides = [["away", game.away_score, home == null ? null : 100 - home],
                       ["home", game.home_score, home]];
        for (const [side, score, odds] of sides) {
          const row = el("div", undefined, "side");
          const values = el("div", undefined, "game-values");
          values.append(el("strong", score));
          if (odds != null) values.append(el("span", odds + "% pregame", "venue"));
          row.append(gameSide(game[side], gameContext[side]), values);
          heading.append(row);
        }
        const details = gameDetails(sides.map(([side]) => ({
          team: game[side], info: gameContext[side], starter: gameContext.starters?.[side],
        })), game.date, false);
        if (home != null) {
          const source = game.odds_source === "replay" ? "Historical replay" : "Saved forecast";
          const favorite = game.p_home > 0.5 ? game.home : game.away;
          const oddsNote = game.p_home === 0.5 ? "Even odds" :
            (shortNames[favorite] ?? teamName(favorite)) + " favored";
          details.append(el("p", source + " · " + oddsNote, "game-context-date"));
        }
        card.append(details);
        box.append(card);
      }
    }
    picker.addEventListener("change", render);
    render();
  } catch {
    box.textContent = "Past games are temporarily unavailable.";
  }
}

function standingsPicker() {
  const select = byId("standings-scope");
  const host = select.parentElement;
  const group = el("optgroup");
  group.label = "Teams";
  for (const code of Object.keys(names).sort((a, b) => teamName(a).localeCompare(teamName(b)))) {
    group.append(new Option(teamName(code), code));
  }
  select.append(group);

  const picker = el("details", undefined, "scope-picker");
  const summary = el("summary");
  summary.setAttribute("aria-label", "Show teams");
  const menu = el("div", undefined, "scope-menu");
  const options = [...select.options].map(option => {
    const button = el("button");
    button.type = "button";
    if (names[option.value]) button.append(teamLabel(option.value));
    else button.textContent = option.textContent;
    button.addEventListener("click", () => {
      select.value = option.value;
      select.dispatchEvent(new Event("change"));
      picker.open = false;
      summary.focus();
    });
    menu.append(button);
    return [option, button];
  });
  function showSelection() {
    const option = select.selectedOptions[0];
    summary.setAttribute("aria-label", "Show teams: " + option.textContent);
    summary.replaceChildren(names[option.value] ? teamLabel(option.value) : option.textContent);
    for (const [candidate, button] of options) button.setAttribute("aria-pressed", candidate === option);
  }
  select.addEventListener("change", showSelection);
  picker.addEventListener("keydown", event => {
    if (event.key === "Escape" && picker.open) {
      picker.open = false;
      summary.focus();
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!picker.contains(event.target)) picker.open = false;
  });
  showSelection();
  picker.append(summary, menu);
  host.after(picker);
  host.hidden = true;
}

async function start() {
  const [pointer, images, gameContext] = await Promise.all([
    json("./data/latest.json"),
    json("./shot-map/logos.json").catch(() => ({})),
    json("./data/game-context.json").catch(() => ({})),
  ]);
  logos = images;
  if (pointer.schema_version !== 1 || !/^forecast-[0-9a-f]{16}\.json$/.test(pointer.forecast)) throw new Error("Unknown snapshot");
  const s = await json("./data/" + pointer.forecast);
  if (![1, 2].includes(s.schema_version)) throw new Error("Unknown forecast version");
  byId("season").textContent = s.season + "–" + String(s.season+1).slice(-2) + " regular season";
  byId("lead-summary").textContent = "Game odds and projected finishes for all 32 teams, based on " +
    s.simulations.toLocaleString("en-US") + " simulations of the season from " + day(s.as_of) + ".";
  const stamp = byId("updated");
  stamp.dateTime = s.updated_at;
  stamp.textContent = eastern(s.updated_at,{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
  byId("method").textContent = "We look at how teams and goalies have played recently, then play out the rest of the season thousands of times. Each run starts with the points teams have already earned and allows for hot and cold stretches." +
    (s.latest_result ? " This run includes results through " + day(s.latest_result) + "." : "");
  race(s.standings);
  const current = gameContext.as_of === s.as_of ? gameContext.current : {};
  matchups(s.games, current, s.goalies, s.as_of);
  pastGames(gameContext.historical ?? {});
  standingsPicker();
  const team = ["team","Team",teamName,true];
  const standingsColumns = [team,["games_played","Played"]];
  if (s.schema_version === 2) standingsColumns.push(["elo","Elo",fixed(1)]);
  standingsColumns.push(["points","Points"],["projected_points","Projected",fixed(1)],
    ["p10","10th pct.",fixed(0)],["p90","90th pct.",fixed(0)]);
  table("standings",s.standings,standingsColumns,"projected_points");
  table("goalies",s.goalies,[["name","Goalie",null,true],["team","Club",null,true],["start_share","Start share",percent],["gsax_per_100","GSAx / 100",signed]],"gsax_per_100");
  byId("report").hidden = false;
  byId("status").hidden = true;
}
start().catch(() => {
  byId("status").textContent = "The forecast could not be loaded. Refresh the page to try again.";
});
