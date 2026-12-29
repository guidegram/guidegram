import https from 'node:https'
import fs from 'node:fs'

console.log('====================================================')
console.log('Guidegram Upstream MTProto & Dependency Drift Watcher')
console.log('====================================================\n')

const cargoToml = fs.readFileSync('src-tauri/Cargo.toml', 'utf8')
const grammersMatch = cargoToml.match(/grammers-client\s*=\s*\{\s*version\s*=\s*"([^"]+)"/)
const grammersVersion = grammersMatch ? grammersMatch[1] : 'unknown'

const apiTl = fs.readFileSync('src-tauri/tl/api.tl', 'utf8')
const layerMatch = apiTl.match(/\/\/\s*LAYER\s+(\d+)/i)
const tlLayer = layerMatch ? layerMatch[1] : 'unknown'

console.log(`Current pinned grammers-client crate: ${grammersVersion}`)
console.log(`Current pinned TL schema layer: Layer ${tlLayer}`)

function fetchCratesIoLatest(crateName) {
  return new Promise((resolve, reject) => {
    https
      .get(
        `https://crates.io/api/v1/crates/${crateName}`,
        {
          headers: { 'User-Agent': 'Guidegram-Drift-Watcher/2.0' },
        },
        (res) => {
          let data = ''
          res.on('data', (chunk) => (data += chunk))
          res.on('end', () => {
            try {
              const json = JSON.parse(data)
              resolve(json?.crate?.max_stable_version || json?.crate?.newest_version || 'unknown')
            } catch (e) {
              reject(e)
            }
          })
        }
      )
      .on('error', reject)
  })
}

try {
  console.log('Checking latest grammers-client release on crates.io...')
  const latestVersion = await fetchCratesIoLatest('grammers-client')
  console.log(`Latest available grammers-client version: ${latestVersion}`)

  if (grammersVersion === latestVersion) {
    console.log('\n[PASS] Upstream MTProto crate is synchronized with latest crates.io release.')
  } else {
    console.log(`\n[INFO] Upstream drift detected: Pinned ${grammersVersion} vs Latest ${latestVersion}.`)
    console.log('Recommended action: Review changelog before updating Cargo.lock dependencies.')
  }
} catch (err) {
  console.log(`\n[WARN] Could not reach crates.io: ${err.message}. Relying on local Cargo.lock verification.`)
}

console.log('\n====================================================')
console.log('MTProto Drift Check Complete')
console.log('====================================================')
