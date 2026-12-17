// Pretend Lyrion server for trying the app without a real one: node scripts/mock-lyrion.mjs [port]
import http from 'node:http'
const port = Number(process.argv[2] || 9000)
const palette = [['#f2d27a', '#e98a2b'], ['#9fb8d6', '#2f4a7a'], ['#1d2b55', '#0c1430'], ['#5a2a8a', '#f08a3c'], ['#c74b4b', '#2b1a1a'], ['#2f7a6a', '#d6e8c8'], ['#3a2530', '#f0a05a'], ['#e8d9c0', '#6b4a2b']]
const album_names = ['Harbour Lights', 'Slow Engines', 'North Road', 'Paper Moons', 'Velvet Static', 'Glass Weather', 'Long Division', 'Small Hours', 'Copper Coast', 'Field Recordings', 'Quiet Machines', 'Late Trains']
const artist_names = ['The Marlow Quartet', 'Ida Brandt', 'Kestrel & Vane', 'Oskar Lind Trio', 'June Avery', 'Sable Choir']
const albums = album_names.map((album, index) => ({ id: index + 1, album, artist: artist_names[index % artist_names.length], artist_id: (index % artist_names.length) + 1, year: 2014 + index, artwork_track_id: 'a' + (index + 1) }))
const song_words = ['Night Ferry', 'Lanterns on the Water', 'Breakwater', 'Tide Tables', 'The Pilot House', 'Fog Signal', 'Low Water Blues', 'Last Boat Home', 'Signal Box', 'Morning Light']
const tracksFor = album => song_words.slice(0, 8).map((title, index) => ({ id: album.id * 100 + index, title: album.id === 1 ? title : `${title.split(' ')[0]} ${album.album.split(' ')[1] || 'Song'}`, tracknum: String(index + 1), duration: 200 + ((album.id * 37 + index * 53) % 220), artist: album.artist, album: album.album, album_id: album.id, artwork_track_id: album.artwork_track_id, type: 'flc', samplerate: '44100', samplesize: '16' }))
const players = [{ playerid: 'aa:aa:aa:00:00:01', name: 'Living room', model: 'squeezelite', power: 1, connected: 1 }, { playerid: 'aa:aa:aa:00:00:02', name: 'Study', model: 'squeezelite', power: 1, connected: 1 }, { playerid: 'aa:aa:aa:00:00:03', name: 'Kitchen', model: 'squeezelite', power: 1, connected: 1 }, { playerid: 'aa:aa:aa:00:00:04', name: 'Bedroom', model: 'squeezelite', power: 0, connected: 1 }]
const state = {}
for (const player of players) state[player.playerid] = { queue: player.name === 'Kitchen' ? [] : tracksFor(albums[player.name === 'Study' ? 2 : 0]).concat(tracksFor(albums[5])), index: 0, mode: player.name === 'Bedroom' ? 'stop' : 'play', time: 124, at: Date.now(), volume: 62 }
const positionOf = player_state => player_state.mode === 'play' ? player_state.time + (Date.now() - player_state.at) / 1000 : player_state.time
function runCommand(player_id, command) {
  const verb = command[0], args = command.slice(1), player_state = state[player_id], value = a => String(args.find(each => String(each).startsWith(a + ':')) || '').slice(a.length + 1)
  const filtered = list => { const search_for = value('search').toLowerCase(); return search_for ? list.filter(item => JSON.stringify(item).toLowerCase().includes(search_for)) : list }
  if (verb === 'serverstatus') return { version: '9.0.3', players_loop: players.map(player => Object.assign({}, player, { isplaying: state[player.playerid].mode === 'play' ? 1 : 0 })) }
  if (verb === 'albums') { let list = filtered(albums); if (value('artist_id')) list = list.filter(album => album.artist_id === Number(value('artist_id'))); if (value('sort') === 'random') list = list.slice().sort(() => Math.random() - 0.5); return { count: list.length, albums_loop: list.slice(Number(args[0]), Number(args[0]) + Number(args[1])) } }
  if (verb === 'artists') { const list = filtered(artist_names.map((artist, index) => ({ id: index + 1, artist }))); return { count: list.length, artists_loop: list } }
  if (verb === 'titles') { if (value('album_id')) return { titles_loop: tracksFor(albums[Number(value('album_id')) - 1]) }; return { titles_loop: filtered(albums.flatMap(tracksFor)).slice(0, 30) } }
  if (verb === 'playlists' && args[0] === 'tracks') return { playlisttracks_loop: tracksFor(albums[1]).concat(tracksFor(albums[4])) }
  if (verb === 'playlists') return { playlists_loop: [{ id: 1, playlist: 'Sunday morning' }, { id: 2, playlist: 'Dinner' }] }
  if (verb === 'musicfolder') return value('folder_id') ? { folder_loop: tracksFor(albums[Number(value('folder_id')) % albums.length]).map(track => ({ id: track.id, filename: track.title, type: 'track', duration: track.duration, artwork_track_id: track.artwork_track_id })) } : { folder_loop: artist_names.map((artist, index) => ({ id: index + 1, filename: artist, type: 'folder' })) }
  if (verb === 'radios') return { radioss_loop: [{ cmd: 'search', name: 'Search radio' }, { cmd: 'local', name: 'Local radio' }] }
  if (verb === 'apps') return { appss_loop: [{ cmd: 'podcasts', name: 'Podcasts' }] }
  if (args[0] === 'items') return { loop_loop: value('item_id') ? [{ id: value('item_id') + '.0', name: 'Harbour FM', isaudio: 1, hasitems: 0 }, { id: value('item_id') + '.1', name: 'Coast Jazz', isaudio: 1, hasitems: 0 }] : [{ id: '0', name: 'Morning stations', isaudio: 0, hasitems: 1 }, { id: '1', name: 'Night Ferry', isaudio: 1, hasitems: 0 }] }
  if (!player_state) return {}
  // Keep track time moving and step to the next track at the end
  const current = () => player_state.queue[player_state.index]
  while (player_state.mode === 'play' && current() && positionOf(player_state) > current().duration) { player_state.time = positionOf(player_state) - current().duration; player_state.at = Date.now(); player_state.index = (player_state.index + 1) % player_state.queue.length }
  const setTime = seconds => { player_state.time = seconds; player_state.at = Date.now() }
  if (verb === 'status') return { mode: player_state.mode, time: positionOf(player_state), duration: current()?.duration, 'mixer volume': player_state.volume, power: players.find(player => player.playerid === player_id).power, playlist_cur_index: String(player_state.index), playlist_tracks: player_state.queue.length, playlist_loop: player_state.queue.map((track, index) => Object.assign({ 'playlist index': index }, track)) }
  if (verb === 'pause') { setTime(positionOf(player_state)); player_state.mode = player_state.mode === 'play' ? 'pause' : 'play' }
  if (verb === 'time') setTime(Number(args[0]))
  if (verb === 'power') players.find(player => player.playerid === player_id).power = Number(args[0])
  if (verb === 'mixer') player_state.volume = Number(args[1])
  if (verb === 'playlist') {
    if (args[0] === 'index') { const step = String(args[1]); player_state.index = /^[+-]/.test(step) ? Math.max(0, Math.min(player_state.queue.length - 1, player_state.index + Number(step))) : Number(step); setTime(0); player_state.mode = 'play' }
    if (args[0] === 'delete') { const removed = Number(args[1]); player_state.queue.splice(removed, 1); if (removed < player_state.index) player_state.index-- }
    if (args[0] === 'clear') { player_state.queue = []; player_state.index = 0; player_state.mode = 'stop' }
    if (args[0] === 'move') { const [moved] = player_state.queue.splice(Number(args[1]), 1); player_state.queue.splice(Number(args[2]), 0, moved) }
  }
  if (verb === 'playlistcontrol') {
    const added = value('album_id') ? tracksFor(albums[Number(value('album_id')) - 1]) : value('track_id').split(',').map(id => albums.flatMap(tracksFor).find(track => track.id === Number(id))).filter(Boolean)
    const how = value('cmd')
    if (how === 'load') { player_state.queue = added; player_state.index = 0; setTime(0); player_state.mode = 'play' }
    if (how === 'add') player_state.queue = player_state.queue.concat(added)
    if (how === 'insert') player_state.queue = player_state.queue.slice(0, player_state.index + 1).concat(added, player_state.queue.slice(player_state.index + 1))
  }
  return {}
}
const escapeXml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
function coverSvg(art_id) {
  const number = Number(String(art_id).replace(/\D/g, '')) || 1, album = albums[(number - 1) % albums.length], [top, bottom] = palette[(number - 1) % palette.length]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="${90 + (number * 47) % 120}" cy="190" r="${50 + (number * 13) % 40}" fill="rgba(255,255,255,.25)"/><text x="24" y="56" font-family="Georgia" font-style="italic" font-size="30" fill="#fff">${escapeXml(album.album)}</text><text x="24" y="84" font-family="Helvetica" font-size="12" letter-spacing="3" fill="rgba(255,255,255,.8)">${escapeXml(album.artist.toUpperCase())}</text></svg>`
}
http.createServer((request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*'); response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (request.method === 'OPTIONS') return response.end()
  const cover_match = request.url.match(/^\/music\/([^/]+)\/cover/)
  if (cover_match) { response.setHeader('Content-Type', 'image/svg+xml'); return response.end(coverSvg(cover_match[1])) }
  let body = ''
  request.on('data', chunk => body += chunk)
  request.on('end', () => {
    try { const { id, params } = JSON.parse(body); response.setHeader('Content-Type', 'application/json'); response.end(JSON.stringify({ id, method: 'slim.request', params, result: runCommand(params[0], params[1]) })) }
    catch (error) { response.statusCode = 400; response.end(String(error)) }
  })
}).listen(port, () => console.log(`Pretend Lyrion server on http://localhost:${port}`))
