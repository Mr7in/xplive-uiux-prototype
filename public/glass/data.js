// PLACEHOLDER: platform API. One dataset drives every screen, so figures always agree.
// Footage: public YouTube embeds standing in for Mux/HLS. f = which auto frame is the picture.
const STREAMS = [
  { h:"renoblitz", n:"Reno Blitz", g:"Fortnite", v:11204, t:"Cash cup qualifiers, win or bust", yt:"lJezisnMT-M", f:3, at:640, fol:1 },
  { h:"novadrift", n:"Nova Drift", g:"Rocket League", v:1766, t:"Grand Champ push, ceiling shots only", yt:"jA7JMHt9R6o", f:3, at:1500 },
  { h:"mirelasun", n:"Mirela Sun", g:"League of Legends", v:8930, t:"Challenger jungle, first blood calls on every game", yt:"MSAv87XaaeI", f:2, at:4200, fol:1 },
  { h:"kovac", n:"Kovac", g:"Counter-Strike 2", v:6412, t:"FACEIT level 10 grind, call my clutches", yt:"x-m24USPutM", f:1, at:300 },
  { h:"vinnymoretti", n:"Vinny Moretti", g:"GTA V", v:7655, t:"The Pacific Standard job, take three", yt:"9LnEko94knI", f:3, at:9000 },
  { h:"marblerally", n:"Marble Rally", g:"Marble racing", v:1284, t:"Grand Prix night, 8 heats", yt:"KcygF0N504E", f:1, at:900, fol:1 },
  { h:"sophie-carter", n:"Sophie Carter", g:"IRL", v:1980, t:"Baltic coast walk, day 9", yt:"GwWhkQ0psxU", f:3, at:3900 },
  { h:"diegoferraz", n:"Diego Ferraz", g:"EA Sports FC 26", v:3402, t:"Weekend League 15 and 0 attempt", yt:"0DhlHlUX3eA", f:3, at:200 },
  { h:"ashokafor", n:"Ash Okafor", g:"Valorant", v:4118, t:"Radiant ranked, Jett only", yt:"2LnFuREmbpk", f:2, at:500 },
  { h:"nordic-slots-god", n:"Nordic Slots God", g:"Slots", v:842, t:"Bonus hunt 212, viewers pick the slot", yt:"A5cDsm1XdUc", f:3, at:240 },
  { h:"bramstone", n:"Bram Stone", g:"Minecraft", v:2011, t:"Old Town build, day 41", yt:"Dy3VtjcHdCs", f:2, at:5400 },
  { h:"ironines", n:"Iron Ines", g:"Fitness", v:1102, t:"100 push-ups in 5 minutes, round 4", yt:"rayH_WiIAi0", f:1, at:600 },
];
// PLACEHOLDER: creator questions. s = seconds left, d = seconds it was opened for, y/n = USDC in each pool.
const QUESTIONS = [
  { id:"q1", h:"renoblitz", q:"Will Reno win this match?", rule:"First place only. Settles when the match ends on stream.", y:915, n:2620, s:221, d:300, ev:{YES:"Victory Royale screen",NO:"Eliminated in 4th place"} },
  { id:"q2", h:"kovac", q:"Will Kovac win the next clutch round?", rule:"Next round where Kovac is the last player alive on his team.", y:1244, n:1560, s:318, d:480, ev:{YES:"Clutch won, 1 against 2",NO:"Last alive, round lost"} },
  { id:"q3", h:"kovac", q:"Will this map go to overtime?", rule:"Overtime starts at 12 to 12.", y:310, n:842, s:905, d:1200, ev:{YES:"Score 12 to 12, overtime",NO:"Map ended 13 to 9"} },
  { id:"q4", h:"mirelasun", q:"Will Mirela's team get first blood?", rule:"Settles on the in-game first blood announcement.", y:2005, n:1132, s:74, d:180, ev:{YES:"First blood on bot lane",NO:"First blood to the other team"} },
  { id:"q5", h:"vinnymoretti", q:"Will the crew escape with the vault cash?", rule:"Crew back at the safehouse with the cash.", y:1670, n:1405, s:1260, d:1800, ev:{YES:"Crew at the safehouse with the cash",NO:"Crew arrested at the bridge"} },
  { id:"q6", h:"marblerally", q:"Will the red marble win heat 3?", rule:"Official finish of heat 3 as shown on stream.", y:571, n:350, s:102, d:240, ev:{YES:"Red marble first through the gate",NO:"Blue marble first through the gate"} },
  { id:"q7", h:"diegoferraz", q:"Will Diego pack a 90+ player in the next pack?", rule:"Next pack opened after this question closes.", y:306, n:493, s:391, d:600, ev:{YES:"91 rated winger packed",NO:"Best pull an 87 midfielder"} },
  { id:"q8", h:"novadrift", q:"Will Nova score from the ceiling this match?", rule:"Any goal straight off a ceiling shot.", y:188, n:264, s:266, d:420, ev:{YES:"Ceiling goal at 1:12",NO:"Match ended, no ceiling goal"} },
  { id:"q9", h:"ironines", q:"Will Ines finish 100 push-ups in 5 minutes?", rule:"On-screen timer and counter.", y:297, n:105, s:548, d:600, ev:{YES:"100th rep at 4:41",NO:"94 reps when time ran out"} },
];
// What the creator asks after the current question is finished.
const NEXT_Q = {
  renoblitz:["Will Reno get 5 eliminations next match?","Eliminations on the end screen."],
  kovac:["Will Kovac win the pistol round?","First round after half time."],
  mirelasun:["Will Mirela's team take the first dragon?","First dragon of the game."],
  vinnymoretti:["Will the crew lose the police in 3 minutes?","Wanted level cleared, timer on screen."],
  marblerally:["Will the red marble win heat 4?","Official finish of heat 4."],
  diegoferraz:["Will Diego score in the first half?","Any goal before half time."],
  novadrift:["Will Nova win the next match?","Final score on the end screen."],
  ironines:["Will Ines hold a plank for 3 minutes?","On-screen timer."],
};
const PAST = {
  renoblitz:[["Will Reno reach the final circle?","YES",1840,"18:42"],["Will Reno get the first elimination?","NO",962,"18:20"],["Will Reno land at the castle?","YES",715,"18:03"]],
  "sophie-carter":[["Will Sophie reach the lighthouse before sunset?","YES",763,"16:22"],["Will Sophie see a seal today?","NO",412,"15:10"],["Will it rain before noon?","NO",288,"12:00"]],
  kovac:[["Will Kovac's team win the first half?","YES",2210,"18:55"],["Will Kovac get an ace?","NO",1904,"18:31"]],
};
const CHAT = {
  _:["he's so locked in today","first time here, love this","that was close","chat calm down","no way that just happened","clip that","where is everyone from?","hello from Riga","this run is different","I believe","big if true","ok that was clean","good evening everyone","how long is the stream today?","my heart rate right now","that angle though","ha, called it","someone make this a poster","just got home, what did I miss?","nothing, sit down","this is my favourite part","wait for it","told you all"],
  renoblitz:["rotate left, zone is closing","storm is pulling top side","he always wins from this spot","19 left, easy","shields first Reno","don't push the bus team"],
  "sophie-carter":["the light is unreal right now","is that the old lighthouse?","wind sounds rough","day 9 and still smiling","bring a warmer jacket tomorrow"],
};
const NAMES = ["tallinn_tom","mossy","kaja_k","pixelpete","nightowl","jorge88","ayla","benji_x","sunnyside","rasmus_v","orbit","lena.w"];
