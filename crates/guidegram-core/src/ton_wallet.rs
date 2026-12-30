//! Pure-Rust TON Wallet Engine (`CAP-020` / `D1`).
//!
//! Note on external C++ dependencies:
//! Native C++ `tde2e` (`tdlib/td -DTD_E2E_ONLY=ON`) shared-library linking is externally
//! blocked in this repository (no vendored C++ TDLib build toolchain). This module provides
//! a self-contained pure-Rust TON wallet custody, mnemonic/Ed25519 key derivation (`ring`),
//! v4R2/v3R2 address derivation with CRC16-XMODEM checksums, deterministic TON Cell & BOC
//! (`b5ee9c72...`) serialization, and AES-256-GCM encrypted local secret custody.

use crate::vault_crypto::{aes256_gcm_decrypt_impl, aes256_gcm_encrypt_impl, sha256_impl};
use pbkdf2::pbkdf2_hmac;
use ring::hmac;
use ring::signature::{Ed25519KeyPair, KeyPair, UnparsedPublicKey, ED25519};
use serde::{Deserialize, Serialize};
use sha2::Sha512;
use std::collections::HashMap;
use zeroize::{Zeroize, Zeroizing};

pub const DEFAULT_SUBWALLET_ID: u32 = 698_983_191; // 0x29a9a317
pub const BOC_GENERIC_MAGIC: u32 = 0xb5ee_9c72;
pub const TON_DEFAULT_SEED_SALT: &[u8] = b"TON default seed";
pub const TON_PBKDF2_ROUNDS: u32 = 100_000;
pub const BIP39_PBKDF2_ROUNDS: u32 = 2_048;

const V4R2_CODE_BOC_B64: &str = "te6ccgECFAEAAtQAART/APSkE/S88sgLAQIBIAIDAgFIBAUE+PKDCNcYINMf0x/THwL4I7vyZO1E0NMf0x/T//QE0VFDuvKhUVG68qIF+QFUEGT5EPKj+AAkpMjLH1JAyx9SMMv/UhD0AMntVPgPAdMHIcAAn2xRkyDXSpbTB9QC+wDoMOAhwAHjACHAAuMAAcADkTDjDQOkyMsfEssfy/8QERITAubQAdDTAyFxsJJfBOAi10nBIJJfBOAC0x8hghBwbHVnvSKCEGRzdHK9sJJfBeAD+kAwIPpEAcjKB8v/ydDtRNCBAUDXIfQEMFyBAQj0Cm+hMbOSXwfgBdM/yCWCEHBsdWe6kjgw4w0DghBkc3RyupJfBuMNBgcCASAICQB4AfoA9AQw+CdvIjBQCqEhvvLgUIIQcGx1Z4MesXCAGFAEywUmzxZY+gIZ9ADLaRfLH1Jgyz8gyYBA+wAGAIpQBIEBCPRZMO1E0IEBQNcgyAHPFvQAye1UAXKwjiOCEGRzdHKDHrFwgBhQBcsFUAPPFiP6AhPLassfyz/JgED7AJJfA+ICASAKCwBZvSQrb2omhAgKBrkPoCGEcNQICEekk30pkQzmkD6f+YN4EoAbeBAUiYcVnzGEAgFYDA0AEbjJftRNDXCx+AA9sp37UTQgQFA1yH0BDACyMoHy//J0AGBAQj0Cm+hMYAIBIA4PABmtznaiaEAga5Drhf/AABmvHfaiaEAQa5DrhY/AAG7SB/oA1NQi+QAFyMoHFcv/ydB3dIAYyMsFywIizxZQBfoCFMtrEszMyXP7AMhAFIEBCPRR8qcCAHCBAQjXGPoA0z/IVCBHgQEI9FHyp4IQbm90ZXB0gBjIywXLAlAGzxZQBPoCFMtqEssfyz/Jc/sAAgBsgQEI1xj6ANM/MFIkgQEI9Fnyp4IQZHN0cnB0gBjIywXLAlAFzxZQA/oCE8tqyx8Syz/Jc/sAAAr0AMntVA==";
const V3R2_CODE_BOC_B64: &str = "te6cckEBAQEAcQAA3v8AIN0gggFMl7ohggEznLqxn3Gw7UTQ0x/THzHXC//jBOCk8mCDCNcYINMf0x/TH/gjE7vyY+1E0NMf0x/T/9FRMrryoVFEuvKiBPkBVBBV+RDyo/gAkyDXSpbTB9QC+wDo0QGkyMsfyx/L/8ntVBC9ba0=";

const BIP39_ENGLISH_WORDS_STR: &str = include_str_fallback!();

macro_rules! include_str_fallback {
    () => {
        concat!(
            "abandon ability able about above absent absorb abstract absurd abuse access accident account accuse achieve acid acoustic acquire across act action actor actress actual adapt add addict address adjust admit adult advance advice aerobic affair afford afraid again age agent agree ahead aim air airport aisle alarm album alcohol alert alien all alley allow almost alone alpha already also alter always amateur amazing among amount amused analyst anchor ancient anger angle angry animal ankle announce annual another answer antenna antique anxiety any apart apology appear apple approve april arch arctic area arena argue arm armed armor army around arrange arrest arrive arrow art artefact artist artwork ask aspect assault asset assist assume asthma athlete atom attack attend attitude attract auction audit august aunt author auto autumn average avocado avoid awake aware away awesome awful awkward axis ",
            "baby bachelor bacon badge bag balance balcony ball bamboo banana banner bar barely bargain barrel base basic basket battle beach bean beauty because become beef before begin behave behind believe below belt bench benefit best betray better between beyond bicycle bid bike bind biology bird birth bitter black blade blame blanket blast bleak bless blind blood blossom blouse blue blur blush board boat body boil bomb bone bonus book boost border boring borrow boss bottom bounce box boy bracket brain brand brass brave bread breeze brick bridge brief bright bring brisk broccoli broken bronze broom brother brown brush bubble buddy budget buffalo build bulb bulk bullet bundle bunker burden burger burst bus business busy butter buyer buzz ",
            "cabbage cabin cable cactus cage cake call calm camera camp can canal cancel candy cannon canoe canvas canyon capable capital captain car carbon card cargo carpet carry cart case cash casino castle casual cat catalog catch category cattle caught cause caution cave ceiling celery cement census century cereal certain chair chalk champion change chaos chapter charge chase chat cheap check cheese chef cherry chest chicken chief child chimney choice choose chronic chuckle chunk churn cigar cinnamon circle citizen city civil claim clap clarify claw clay clean clerk clever click client cliff climb clinic clip clock clog close cloth cloud clown club clump cluster clutch coach coast coconut code coffee coil coin collect color column combine come comfort comic common company concert conduct confirm congress connect consider control convince cook cool copper copy coral core corn correct cost cotton couch country couple course cousin cover coyote crack cradle craft cram crane crash crater crawl crazy cream credit creek crew cricket crime crisp critic crop cross crouch crowd crucial cruel cruise crumble crunch crush cry crystal cube culture cup cupboard curious current curtain curve cushion custom cute cycle ",
            "dad damage damp dance danger daring dash daughter dawn day deal debate debris decade december decide decline decorate decrease deer defense define defy degree delay deliver demand demise denial dentist deny depart depend deposit depth deputy derive describe desert design desk despair destroy detail detect develop device devote diagram dial diamond diary dice diesel diet differ digital dignity dilemma dinner dinosaur direct dirt disagree discover disease dish dismiss disorder display distance divert divide divorce dizzy doctor document dog doll dolphin domain donate donkey donor door dose double dove draft dragon drama drastic draw dream dress drift drill drink drip drive drop drum dry duck dumb dune during dust dutch duty dwarf dynamic ",
            "eager eagle early earn earth easily east easy echo ecology economy edge edit educate effort egg eight either elbow elder electric elegant element elephant elevator elite else embark embody embrace emerge emotion employ empower empty enable enact end endless endorse enemy energy enforce engage engine enhance enjoy enlist enough enrich enroll ensure enter entire entry envelope episode equal equip era erase erode erosion error erupt escape essay essence estate eternal ethics evidence evil evoke evolve exact example excess exchange excite exclude excuse execute exercise exhaust exhibit exile exist exit exotic expand expect expire explain expose express extend extra eye eyebrow ",
            "fabric face faculty fade faint faith fall false fame family famous fan fancy fantasy farm fashion fat fatal father fatigue fault favorite feature february federal fee feed feel female fence festival fetch fever few fiber fiction field figure file film filter final find fine finger finish fire firm first fiscal fish fit fitness fix flag flame flash flat flavor flee flight flip float flock floor flower fluid flush fly foam focus fog foil fold follow food foot force forest forget fork fortune forum forward fossil foster found fox fragile frame frequent fresh friend fringe frog front frost frown frozen fruit fuel fun funny furnace fury future ",
            "gadget gain galaxy gallery game gap garage garbage garden garlic garment gas gasp gate gather gauge gaze general genius genre gentle genuine gesture ghost giant gift giggle ginger giraffe girl give glad glance glare glass glide glimpse globe gloom glory glove glow glue goat goddess gold good goose gorilla gospel gossip govern gown grab grace grain grant grape grass gravity great green grid grief grit grocery group grow grunt guard guess guide guilt guitar gun gym ",
            "habit hair half hammer hamster hand happy harbor hard harsh harvest hat have hawk hazard head health heart heavy hedgehog height hello helmet help hen hero hidden high hill hint hip hire history hobby hockey hold hole holiday hollow home honey hood hope horn horror horse hospital host hotel hour hover hub huge human humble humor hundred hungry hunt hurdle hurry hurt husband hybrid ",
            "ice icon idea identify idle ignore ill illegal illness image imitate immense immune impact impose improve impulse inch include income increase index indicate indoor industry infant inflict inform inhale inherit initial inject injury inmate inner innocent input inquiry insane insect inside inspire install intact interest into invest invite involve iron island isolate issue item ivory ",
            "jacket jaguar jar jazz jealous jeans jelly jewel job join joke journey joy judge juice jump jungle junior junk just ",
            "kangaroo keen keep ketchup key kick kid kidney kind kingdom kiss kit kitchen kite kitten kiwi knee knife knock know ",
            "lab label labor ladder lady lake lamp language laptop large later latin laugh laundry lava law lawn lawsuit layer lazy leader leaf learn leave lecture left leg legal legend leisure lemon lend length lens leopard lesson letter level liar liberty library license life lift light like limb limit link lion liquid list little live lizard load loan lobster local lock logic lonely long loop lottery loud lounge love loyal lucky luggage lumber lunar lunch luxury lyrics ",
            "machine mad magic magnet maid mail main major make mammal man manage mandate mango mansion manual maple marble march margin marine market marriage mask mass master match material math matrix matter maximum maze meadow mean measure meat mechanic medal media melody melt member memory mention menu mercy merge merit merry mesh message metal method middle midnight milk million mimic mind minimum minor minute miracle mirror misery miss mistake mix mixed mixture mobile model modify mom moment monitor monkey monster month moon moral more morning mosquito mother motion motor mountain mouse move movie much muffin mule multiply muscle museum mushroom music must mutual myself mystery myth ",
            "naive name napkin narrow nasty nation nature near neck need negative neglect neither nephew nerve nest net network neutral never news next nice night noble noise nominee noodle normal north nose notable note nothing notice novel now nuclear number nurse nut ",
            "oak obey object oblige obscure observe obtain obvious occur ocean october odor off offer office often oil okay old olive olympic omit once one onion online only open opera opinion oppose option orange orbit orchard order ordinary organ orient original orphan ostrich other outdoor outer output outside oval oven over own owner oxygen oyster ozone ",
            "pact paddle page pair palace palm panda panel panic panther paper parade parent park parrot party pass patch path patient patrol pattern pause pave payment peace peanut pear peasant pelican pen penalty pencil people pepper perfect permit person pet phone photo phrase physical piano picnic picture piece pig pigeon pill pilot pink pioneer pipe pistol pitch pizza place planet plastic plate play please pledge pluck plug plunge poem poet point polar pole police pond pony pool popular portion position possible post potato pottery poverty powder power practice praise predict prefer prepare present pretty prevent price pride primary print priority prison private prize problem process produce profit program project promote proof property prosper protect proud provide public pudding pull pulp pulse pumpkin punch pupil puppy purchase purity purpose purse push put puzzle pyramid ",
            "quality quantum quarter question quick quit quiz quote ",
            "rabbit raccoon race rack radar radio rail rain raise rally ramp ranch random range rapid rare rate rather raven raw razor ready real reason rebel rebuild recall receive recipe record recycle reduce reflect reform refuse region regret regular reject relax release relief rely remain remember remind remove render renew rent reopen repair repeat replace report require rescue resemble resist resource response result retire retreat return reunion reveal review reward rhythm rib ribbon rice rich ride ridge rifle right rigid ring riot ripple risk ritual rival river road roast robot robust rocket romance roof rookie room rose rotate rough round route royal rubber rude rug rule run runway rural ",
            "sad saddle sadness safe sail salad salmon salon salt salute same sample sand satisfy satoshi sauce sausage save say scale scan scare scatter scene scheme school science scissors scorpion scout scrap screen script scrub sea search season seat second secret section security seed seek segment select sell seminar senior sense sentence series service session settle setup seven shadow shaft shallow share shed shell sheriff shield shift shine ship shiver shock shoe shoot shop short shoulder shove shrimp shrug shuffle shy sibling sick side siege sight sign silent silk silly silver similar simple since sing siren sister situate six size skate sketch ski skill skin skirt skull slab slam sleep slender slice slide slight slim slogan slot slow slush small smart smile smoke smooth snack snake snap sniff snow soap soccer social sock soda soft solar soldier solid solution solve someone song soon sorry sort soul sound soup source south space spare spatial spawn speak special speed spell spend sphere spice spider spike spin spirit split spoil sponsor spoon sport spot spray spread spring spy square squeeze squirrel stable stadium staff stage stairs stamp stand start state stay steak steel stem step stereo stick still sting stock stomach stone stool story stove strategy street strike strong struggle student stuff stumble style subject submit subway success such sudden suffer sugar suggest suit summer sun sunny sunset super supply supreme sure surface surge surprise surround survey suspect sustain swallow swamp swap swarm swear sweet swift swim swing switch sword symbol symptom syrup system ",
            "table tackle tag tail talent talk tank tape target task taste tattoo taxi teach team tell ten tenant tennis tent term test text thank that theme then theory there they thing this thought three thrive throw thumb thunder ticket tide tiger tilt timber time tiny tip tired tissue title toast tobacco today toddler toe together toilet token tomato tomorrow tone tongue tonight tool tooth top topic topple torch tornado tortoise toss total tourist toward tower town toy track trade traffic tragic train transfer trap trash travel tray treat tree trend trial tribe trick trigger trim trip trophy trouble truck true truly trumpet trust truth try tube tuition tumble tuna tunnel turkey turn turtle twelve twenty twice twin twist two type typical ",
            "ugly umbrella unable unaware uncle uncover under undo unfair unfold unhappy uniform unique unit universe unknown unlock until unusual unveil update upgrade uphold upon upper upset urban urge usage use used useful useless usual utility ",
            "vacant vacuum vague valid valley valve van vanish vapor various vast vault vehicle velvet vendor venture venue verb verify version very vessel veteran viable vibrant vicious victory video view village vintage violin virtual virus visa visit visual vital vivid vocal voice void volcano volume vote voyage ",
            "wage wagon wait walk wall walnut want warfare warm warrior wash wasp waste water wave way wealth weapon wear weasel weather web wedding weekend weird welcome west wet whale what wheat wheel when where whip whisper wide width wife wild will win window wine wing wink winner winter wire wisdom wise wish witness wolf woman wonder wood wool word work world worry worth wrap wreck wrestle wrist write wrong ",
            "yard year yellow you young youth ",
            "zebra zero zone zoo"
        )
    };
}

use include_str_fallback;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TonWalletVersion {
    V4R2,
    V3R2,
}

impl TonWalletVersion {
    pub fn parse(raw: Option<&str>) -> Result<Self, String> {
        match raw.unwrap_or("v4r2").trim().to_ascii_lowercase().as_str() {
            "v4r2" | "v4" => Ok(Self::V4R2),
            "v3r2" | "v3" => Ok(Self::V3R2),
            other => Err(format!("Unsupported TON wallet version '{other}' (expected v4r2 or v3r2)")),
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Self::V4R2 => "v4r2",
            Self::V3R2 => "v3r2",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DerivationMode {
    Ton,
    Bip39,
}

impl DerivationMode {
    pub fn parse(raw: Option<&str>) -> Result<Self, String> {
        match raw.unwrap_or("ton").trim().to_ascii_lowercase().as_str() {
            "ton" | "ton_default" | "default" => Ok(Self::Ton),
            "bip39" => Ok(Self::Bip39),
            other => Err(format!("Unsupported TON derivation mode '{other}' (expected ton or bip39)")),
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Ton => "ton",
            Self::Bip39 => "bip39",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TonAddress {
    pub workchain: i8,
    pub hash: [u8; 32],
    pub bounceable: bool,
    pub testnet: bool,
}

impl TonAddress {
    pub fn to_raw_string(&self) -> String {
        format!("{}:{}", self.workchain, encode_hex(&self.hash))
    }

    pub fn to_friendly_string(&self, bounceable: bool, testnet: bool) -> String {
        let mut payload = [0u8; 36];
        let mut tag = if bounceable { 0x11u8 } else { 0x51u8 };
        if testnet {
            tag |= 0x80;
        }
        payload[0] = tag;
        payload[1] = self.workchain as u8;
        payload[2..34].copy_from_slice(&self.hash);
        let crc = crc16_xmodem(&payload[0..34]);
        payload[34] = (crc >> 8) as u8;
        payload[35] = (crc & 0xff) as u8;
        encode_base64_url(&payload)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TonAddressMetadata {
    pub raw: String,
    pub bounceable: String,
    pub non_bounceable: String,
    pub testnet_bounceable: String,
    pub workchain: i8,
    pub parsed_bounceable: bool,
    pub parsed_testnet: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalWalletSummary {
    pub initialized: bool,
    pub version: String,
    pub derivation_mode: String,
    pub workchain: i8,
    pub subwallet_id: u32,
    pub public_key_hex: String,
    pub address: String,
    pub non_bounceable_address: String,
    pub raw_address: String,
    pub custody: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SealedWalletRecord {
    pub version: String,
    pub derivation_mode: String,
    pub workchain: i8,
    pub subwallet_id: u32,
    pub public_key_hex: String,
    pub address: String,
    pub non_bounceable_address: String,
    pub raw_address: String,
    pub encrypted_envelope: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferSignRequest {
    pub to_address: String,
    pub amount_nano: u64,
    pub seqno: u32,
    pub valid_until: Option<u32>,
    pub comment: Option<String>,
    pub bounce: Option<bool>,
    pub send_mode: Option<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SignedTransferBoc {
    pub version: String,
    pub from_address: String,
    pub to_address: String,
    pub amount_nano: u64,
    pub seqno: u32,
    pub valid_until: u32,
    pub send_mode: u8,
    pub bounce: bool,
    pub boc_base64: String,
    pub boc_hex: String,
    pub msg_hash_hex: String,
    pub signing_hash_hex: String,
    pub signature_hex: String,
    pub signer_pubkey_hex: String,
    pub verified: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct CustodyPlaintextPayload {
    mnemonic: String,
    passphrase: String,
    seed_hex: String,
    derivation_mode: String,
    version: String,
}

// ============================================================================
// Bitstream & TON Cell / BOC Implementation
// ============================================================================

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TonCell {
    pub bits: Vec<u8>,
    pub bit_len: usize,
    pub refs: Vec<TonCell>,
}

#[derive(Debug, Clone)]
pub struct CellBuilder {
    bits: Vec<u8>,
    bit_len: usize,
    refs: Vec<TonCell>,
}

impl CellBuilder {
    pub fn new() -> Self {
        Self {
            bits: Vec::new(),
            bit_len: 0,
            refs: Vec::new(),
        }
    }

    pub fn store_bit(&mut self, bit: bool) -> Result<&mut Self, String> {
        if self.bit_len >= 1023 {
            return Err("TON Cell capacity exceeded (max 1023 bits)".to_string());
        }
        let byte_idx = self.bit_len / 8;
        let bit_offset = 7 - (self.bit_len % 8);
        if byte_idx >= self.bits.len() {
            self.bits.push(0);
        }
        if bit {
            self.bits[byte_idx] |= 1 << bit_offset;
        }
        self.bit_len += 1;
        Ok(self)
    }

    pub fn store_uint(&mut self, value: u64, bits: usize) -> Result<&mut Self, String> {
        if bits > 64 {
            return Err(format!("store_uint bits={bits} exceeds 64"));
        }
        for i in (0..bits).rev() {
            let bit = ((value >> i) & 1) == 1;
            self.store_bit(bit)?;
        }
        Ok(self)
    }

    pub fn store_int(&mut self, value: i64, bits: usize) -> Result<&mut Self, String> {
        if bits == 0 || bits > 64 {
            return Err(format!("store_int bits={bits} out of range 1..=64"));
        }
        self.store_uint(value as u64, bits)
    }

    pub fn store_bytes(&mut self, bytes: &[u8]) -> Result<&mut Self, String> {
        for &b in bytes {
            self.store_uint(b as u64, 8)?;
        }
        Ok(self)
    }

    pub fn store_coins(&mut self, nano: u128) -> Result<&mut Self, String> {
        if nano == 0 {
            return self.store_uint(0, 4);
        }
        let mut be = nano.to_be_bytes();
        let first_nz = be.iter().position(|&b| b != 0).unwrap_or(be.len());
        let slice = &mut be[first_nz..];
        let byte_len = slice.len();
        if byte_len >= 16 {
            return Err("Coins value exceeds VarUInteger 16".to_string());
        }
        self.store_uint(byte_len as u64, 4)?;
        self.store_bytes(slice)
    }

    pub fn store_address(&mut self, addr: Option<&TonAddress>) -> Result<&mut Self, String> {
        match addr {
            None => self.store_uint(0, 2), // addr_none$00
            Some(a) => {
                self.store_uint(2, 2)?; // addr_std$10
                self.store_bit(false)?; // anycast:(Maybe Anycast) = nothing
                self.store_int(a.workchain as i64, 8)?;
                self.store_bytes(&a.hash)
            }
        }
    }

    pub fn store_builder(&mut self, other: &CellBuilder) -> Result<&mut Self, String> {
        for i in 0..other.bit_len {
            let b = (other.bits[i / 8] >> (7 - (i % 8))) & 1 == 1;
            self.store_bit(b)?;
        }
        for r in &other.refs {
            self.store_ref(r.clone())?;
        }
        Ok(self)
    }

    pub fn store_ref(&mut self, cell: TonCell) -> Result<&mut Self, String> {
        if self.refs.len() >= 4 {
            return Err("TON Cell refs capacity exceeded (max 4 refs)".to_string());
        }
        self.refs.push(cell);
        Ok(self)
    }

    pub fn end_cell(self) -> TonCell {
        TonCell {
            bits: self.bits,
            bit_len: self.bit_len,
            refs: self.refs,
        }
    }
}

impl TonCell {
    pub fn depth(&self) -> u16 {
        let mut max_child = 0u16;
        for r in &self.refs {
            max_child = max_child.max(r.depth().saturating_add(1));
        }
        max_child
    }

    pub fn descriptors(&self) -> [u8; 2] {
        let d1 = (self.refs.len() as u8) & 0x07;
        let full_bytes = self.bit_len / 8;
        let ceil_bytes = self.bit_len.div_ceil(8);
        let d2 = (full_bytes + ceil_bytes) as u8;
        [d1, d2]
    }

    pub fn padded_data(&self) -> Vec<u8> {
        if self.bit_len == 0 {
            return Vec::new();
        }
        let byte_len = self.bit_len.div_ceil(8);
        let mut out = vec![0u8; byte_len];
        let copy_len = out.len().min(self.bits.len());
        out[..copy_len].copy_from_slice(&self.bits[..copy_len]);
        let rem = self.bit_len % 8;
        if rem != 0 {
            let mask = 0xffu8 << (8 - rem);
            let marker = 1u8 << (7 - rem);
            let last = byte_len - 1;
            out[last] = (out[last] & mask) | marker;
        }
        out
    }

    pub fn repr_bytes(&self) -> Vec<u8> {
        let [d1, d2] = self.descriptors();
        let data = self.padded_data();
        let mut out = Vec::with_capacity(2 + data.len() + self.refs.len() * 34);
        out.push(d1);
        out.push(d2);
        out.extend_from_slice(&data);
        for r in &self.refs {
            out.extend_from_slice(&r.depth().to_be_bytes());
        }
        for r in &self.refs {
            out.extend_from_slice(&r.hash());
        }
        out
    }

    pub fn hash(&self) -> [u8; 32] {
        sha256_impl(&self.repr_bytes())
    }

    pub fn to_boc(&self) -> Result<Vec<u8>, String> {
        let mut ordered: Vec<TonCell> = Vec::new();
        let mut index_by_hash: HashMap<[u8; 32], usize> = HashMap::new();
        collect_cells_postorder(self, &mut ordered, &mut index_by_hash);
        // Post-order puts root last; reverse to topological order (root = index 0)
        ordered.reverse();
        let total = ordered.len();
        let mut rev_idx: HashMap<[u8; 32], usize> = HashMap::with_capacity(total);
        for (i, c) in ordered.iter().enumerate() {
            rev_idx.insert(c.hash(), i);
        }

        let ref_size = byte_width(total as u64).max(1);
        let mut payload = Vec::new();
        for c in &ordered {
            let [d1, d2] = c.descriptors();
            payload.push(d1);
            payload.push(d2);
            payload.extend_from_slice(&c.padded_data());
            for r in &c.refs {
                let child_idx = rev_idx
                    .get(&r.hash())
                    .copied()
                    .ok_or_else(|| "Missing child cell during BOC serialization".to_string())?;
                write_be_uint(&mut payload, child_idx as u64, ref_size);
            }
        }

        let offset_size = byte_width(payload.len() as u64).max(1);
        // Flags: has_idx=0, has_crc32c=0, has_cache_bits=0, flags=0, size=ref_size
        let flags_byte = (ref_size as u8) & 0x07;

        let mut boc = Vec::with_capacity(6 + 3 * ref_size + offset_size + payload.len());
        boc.extend_from_slice(&BOC_GENERIC_MAGIC.to_be_bytes());
        boc.push(flags_byte);
        boc.push(offset_size as u8);
        write_be_uint(&mut boc, total as u64, ref_size);
        write_be_uint(&mut boc, 1, ref_size); // roots = 1
        write_be_uint(&mut boc, 0, ref_size); // absent = 0
        write_be_uint(&mut boc, payload.len() as u64, offset_size);
        write_be_uint(&mut boc, 0, ref_size); // root_list[0] = 0
        boc.extend_from_slice(&payload);
        Ok(boc)
    }

    pub fn from_boc(bytes: &[u8]) -> Result<Vec<TonCell>, String> {
        if bytes.len() < 10 {
            return Err("BOC buffer too short".to_string());
        }
        let magic = u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
        if magic != BOC_GENERIC_MAGIC {
            return Err(format!("Unsupported BOC magic 0x{magic:08x}"));
        }
        let flags_byte = bytes[4];
        let has_idx = (flags_byte & 0x80) != 0;
        let has_crc32c = (flags_byte & 0x40) != 0;
        let has_cache_bits = (flags_byte & 0x20) != 0;
        let ref_size = (flags_byte & 0x07) as usize;
        let offset_size = bytes[5] as usize;
        if ref_size == 0 || ref_size > 4 || offset_size == 0 || offset_size > 8 {
            return Err("Invalid BOC ref_size or offset_size".to_string());
        }

        let mut pos = 6usize;
        let cells_count = read_be_uint(bytes, &mut pos, ref_size)? as usize;
        let roots_count = read_be_uint(bytes, &mut pos, ref_size)? as usize;
        let _absent_count = read_be_uint(bytes, &mut pos, ref_size)?;
        let tot_cells_size = read_be_uint(bytes, &mut pos, offset_size)? as usize;

        let mut root_indices = Vec::with_capacity(roots_count);
        for _ in 0..roots_count {
            root_indices.push(read_be_uint(bytes, &mut pos, ref_size)? as usize);
        }
        if has_idx {
            let idx_entry = offset_size + usize::from(has_cache_bits);
            let skip = cells_count
                .checked_mul(idx_entry)
                .ok_or_else(|| "BOC index size overflow".to_string())?;
            pos = pos
                .checked_add(skip)
                .ok_or_else(|| "BOC index offset overflow".to_string())?;
        }

        let end = pos
            .checked_add(tot_cells_size)
            .ok_or_else(|| "BOC payload size overflow".to_string())?;
        let crc_extra = if has_crc32c { 4 } else { 0 };
        if bytes.len() < end + crc_extra {
            return Err("BOC truncated before cell payload end".to_string());
        }

        #[derive(Clone)]
        struct RawCellNode {
            bits: Vec<u8>,
            bit_len: usize,
            ref_indices: Vec<usize>,
        }

        let mut raw_nodes = Vec::with_capacity(cells_count);
        let mut cursor = pos;
        for _ in 0..cells_count {
            if cursor + 2 > end {
                return Err("BOC truncated reading cell descriptors".to_string());
            }
            let d1 = bytes[cursor];
            let d2 = bytes[cursor + 1];
            cursor += 2;
            let is_exotic = (d1 & 0x08) != 0;
            if is_exotic {
                return Err("Exotic TON cells are not supported in standard wallet BOCs".to_string());
            }
            let refs_len = (d1 & 0x07) as usize;
            let data_bytes = (d2 as usize).div_ceil(2);
            let padded_flag = (d2 & 1) != 0;
            if cursor + data_bytes + refs_len * ref_size > end {
                return Err("BOC truncated reading cell data/refs".to_string());
            }
            let data_slice = &bytes[cursor..cursor + data_bytes];
            cursor += data_bytes;

            let bit_len = if !padded_flag {
                data_bytes * 8
            } else if data_bytes == 0 {
                0
            } else {
                let last = data_slice[data_bytes - 1];
                if last == 0 {
                    return Err("Invalid BOC bit-padding byte 0x00".to_string());
                }
                let trailing_zeros = last.trailing_zeros() as usize;
                data_bytes * 8 - trailing_zeros - 1
            };

            let mut bits = data_slice.to_vec();
            if padded_flag && !bits.is_empty() {
                let last = bits.len() - 1;
                let rem = bit_len % 8;
                if rem == 0 {
                    bits.pop();
                } else {
                    bits[last] &= 0xffu8 << (8 - rem);
                }
            }

            let mut ref_indices = Vec::with_capacity(refs_len);
            for _ in 0..refs_len {
                let r_idx = read_be_uint(bytes, &mut cursor, ref_size)? as usize;
                if r_idx >= cells_count {
                    return Err("BOC cell reference index out of bounds".to_string());
                }
                ref_indices.push(r_idx);
            }

            raw_nodes.push(RawCellNode {
                bits,
                bit_len,
                ref_indices,
            });
        }

        let mut built: Vec<Option<TonCell>> = vec![None; cells_count];
        for i in (0..cells_count).rev() {
            let node = &raw_nodes[i];
            let mut refs = Vec::with_capacity(node.ref_indices.len());
            for &r_idx in &node.ref_indices {
                let child = built[r_idx]
                    .as_ref()
                    .ok_or_else(|| "BOC cell graph is not topologically ordered".to_string())?
                    .clone();
                refs.push(child);
            }
            built[i] = Some(TonCell {
                bits: node.bits.clone(),
                bit_len: node.bit_len,
                refs,
            });
        }

        let mut roots = Vec::with_capacity(roots_count);
        for r_idx in root_indices {
            let cell = built
                .get(r_idx)
                .and_then(|c| c.as_ref())
                .ok_or_else(|| "BOC root index out of bounds".to_string())?
                .clone();
            roots.push(cell);
        }
        Ok(roots)
    }
}

fn collect_cells_postorder(
    cell: &TonCell,
    ordered: &mut Vec<TonCell>,
    seen: &mut HashMap<[u8; 32], usize>,
) {
    let h = cell.hash();
    if seen.contains_key(&h) {
        return;
    }
    for r in cell.refs.iter().rev() {
        collect_cells_postorder(r, ordered, seen);
    }
    let idx = ordered.len();
    seen.insert(h, idx);
    ordered.push(cell.clone());
}

fn byte_width(val: u64) -> usize {
    if val == 0 {
        return 1;
    }
    ((64 - val.leading_zeros()) as usize).div_ceil(8)
}

fn write_be_uint(out: &mut Vec<u8>, value: u64, width: usize) {
    let bytes = value.to_be_bytes();
    out.extend_from_slice(&bytes[8 - width..]);
}

fn read_be_uint(bytes: &[u8], pos: &mut usize, width: usize) -> Result<u64, String> {
    if *pos + width > bytes.len() {
        return Err("Unexpected EOF reading BOC integer".to_string());
    }
    let mut buf = [0u8; 8];
    buf[8 - width..].copy_from_slice(&bytes[*pos..*pos + width]);
    *pos += width;
    Ok(u64::from_be_bytes(buf))
}

// ============================================================================
// Mnemonic, Key Derivation & Wallet Address Derivation
// ============================================================================

fn bip39_wordlist() -> Vec<&'static str> {
    BIP39_ENGLISH_WORDS_STR.split(' ').collect()
}

pub fn generate_ton_mnemonic(word_count: usize) -> Result<Vec<String>, String> {
    if word_count != 12 && word_count != 24 {
        return Err("Mnemonic word count must be 12 or 24".to_string());
    }
    let entropy_len = if word_count == 24 { 32 } else { 16 };
    let mut entropy = Zeroizing::new(vec![0u8; entropy_len]);
    getrandom::fill(&mut entropy).map_err(|e| format!("CSPRNG failed: {e}"))?;

    let checksum = sha256_impl(&entropy);
    let checksum_bits = entropy_len / 4; // 8 bits for 256-bit entropy, 4 bits for 128-bit
    let words_table = bip39_wordlist();
    if words_table.len() != 2048 {
        return Err("Internal BIP39 wordlist integrity error".to_string());
    }

    let total_bits = entropy_len * 8 + checksum_bits;
    let mut bits = Zeroizing::new(Vec::with_capacity(total_bits));
    for &b in entropy.iter() {
        for i in (0..8).rev() {
            bits.push((b >> i) & 1);
        }
    }
    for i in 0..checksum_bits {
        bits.push((checksum[0] >> (7 - i)) & 1);
    }

    let mut out = Vec::with_capacity(word_count);
    for chunk in bits.chunks(11) {
        let mut idx = 0usize;
        for &bit in chunk {
            idx = (idx << 1) | (bit as usize);
        }
        let word = words_table
            .get(idx)
            .ok_or_else(|| "BIP39 word index out of range".to_string())?;
        out.push((*word).to_string());
    }
    Ok(out)
}

pub fn normalize_mnemonic(raw: &str) -> Result<Zeroizing<Vec<String>>, String> {
    let words: Vec<String> = raw
        .split_whitespace()
        .map(|w| w.trim().to_ascii_lowercase())
        .filter(|w| !w.is_empty())
        .collect();
    if words.len() != 12 && words.len() != 24 {
        return Err(format!(
            "TON/BIP39 mnemonic must contain 12 or 24 words, got {}",
            words.len()
        ));
    }
    let table = bip39_wordlist();
    for w in &words {
        if table.binary_search(&w.as_str()).is_err() {
            return Err(format!("Unknown BIP39/TON mnemonic word '{w}'"));
        }
    }
    Ok(Zeroizing::new(words))
}

pub fn derive_seed_from_mnemonic(
    words: &[String],
    passphrase: &str,
    mode: DerivationMode,
) -> Result<Zeroizing<[u8; 32]>, String> {
    if words.len() != 12 && words.len() != 24 {
        return Err("Mnemonic must be 12 or 24 words".to_string());
    }
    let joined = Zeroizing::new(words.join(" "));
    let mut dk = Zeroizing::new([0u8; 64]);

    match mode {
        DerivationMode::Ton => {
            let mac_key = hmac::Key::new(hmac::HMAC_SHA512, joined.as_bytes());
            let tag = hmac::sign(&mac_key, passphrase.as_bytes());
            let mut entropy = Zeroizing::new(tag.as_ref().to_vec());
            pbkdf2_hmac::<Sha512>(&entropy, TON_DEFAULT_SEED_SALT, TON_PBKDF2_ROUNDS, &mut dk[..]);
            entropy.zeroize();
        }
        DerivationMode::Bip39 => {
            let salt = Zeroizing::new(format!("mnemonic{passphrase}"));
            pbkdf2_hmac::<Sha512>(
                joined.as_bytes(),
                salt.as_bytes(),
                BIP39_PBKDF2_ROUNDS,
                &mut dk[..],
            );
        }
    }

    let mut seed32 = Zeroizing::new([0u8; 32]);
    seed32.copy_from_slice(&dk[..32]);
    Ok(seed32)
}

pub fn keypair_from_seed(seed: &[u8; 32]) -> Result<Ed25519KeyPair, String> {
    Ed25519KeyPair::from_seed_unchecked(seed)
        .map_err(|_| "Failed to initialize Ed25519 keypair from seed".to_string())
}

pub fn wallet_code_cell(version: TonWalletVersion) -> Result<TonCell, String> {
    let b64 = match version {
        TonWalletVersion::V4R2 => V4R2_CODE_BOC_B64,
        TonWalletVersion::V3R2 => V3R2_CODE_BOC_B64,
    };
    let raw = decode_base64_std(b64)?;
    let mut roots = TonCell::from_boc(&raw)?;
    roots
        .pop()
        .ok_or_else(|| "Empty TON wallet code BOC".to_string())
}

pub fn build_wallet_state_init(
    version: TonWalletVersion,
    public_key: &[u8; 32],
    subwallet_id: u32,
) -> Result<TonCell, String> {
    let code = wallet_code_cell(version)?;
    let mut data_b = CellBuilder::new();
    data_b.store_uint(0, 32)?; // seqno = 0
    data_b.store_uint(subwallet_id as u64, 32)?;
    data_b.store_bytes(public_key)?;
    if version == TonWalletVersion::V4R2 {
        data_b.store_bit(false)?; // empty plugins HashmapE
    }
    let data = data_b.end_cell();

    let mut state_b = CellBuilder::new();
    state_b.store_bit(false)?; // split_depth:(Maybe (## 5)) = 0
    state_b.store_bit(false)?; // special:(Maybe TickTock) = 0
    state_b.store_bit(true)?; // code:(Maybe ^Cell) = 1
    state_b.store_bit(true)?; // data:(Maybe ^Cell) = 1
    state_b.store_bit(false)?; // library:(HashmapE 256 SimpleLib) = 0
    state_b.store_ref(code)?;
    state_b.store_ref(data)?;
    Ok(state_b.end_cell())
}

pub fn derive_wallet_address(
    version: TonWalletVersion,
    public_key: &[u8; 32],
    workchain: i8,
    subwallet_id: u32,
) -> Result<TonAddress, String> {
    let state_init = build_wallet_state_init(version, public_key, subwallet_id)?;
    Ok(TonAddress {
        workchain,
        hash: state_init.hash(),
        bounceable: true,
        testnet: false,
    })
}

pub fn parse_ton_address(input: &str) -> Result<TonAddress, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Err("TON address cannot be empty".to_string());
    }
    if let Some((wc_str, hex_str)) = trimmed.split_once(':') {
        let wc: i8 = wc_str
            .trim()
            .parse()
            .map_err(|_| format!("Invalid TON workchain '{wc_str}'"))?;
        let hash_vec = decode_hex(hex_str.trim())?;
        let hash: [u8; 32] = hash_vec
            .try_into()
            .map_err(|_| "Raw TON address hash must be 32 bytes (64 hex chars)".to_string())?;
        return Ok(TonAddress {
            workchain: wc,
            hash,
            bounceable: true,
            testnet: false,
        });
    }

    let bytes = decode_base64_flex(trimmed)?;
    if bytes.len() != 36 {
        return Err(format!(
            "User-friendly TON address must decode to 36 bytes, got {}",
            bytes.len()
        ));
    }
    let expected_crc = crc16_xmodem(&bytes[0..34]);
    let actual_crc = u16::from_be_bytes([bytes[34], bytes[35]]);
    if expected_crc != actual_crc {
        return Err("TON address CRC16-XMODEM checksum mismatch".to_string());
    }

    let mut tag = bytes[0];
    let testnet = (tag & 0x80) != 0;
    if testnet {
        tag &= 0x7f;
    }
    let bounceable = match tag {
        0x11 => true,
        0x51 => false,
        other => return Err(format!("Unsupported TON address tag 0x{other:02x}")),
    };
    let workchain = bytes[1] as i8;
    let mut hash = [0u8; 32];
    hash.copy_from_slice(&bytes[2..34]);
    Ok(TonAddress {
        workchain,
        hash,
        bounceable,
        testnet,
    })
}

pub fn inspect_ton_address(input: &str) -> Result<TonAddressMetadata, String> {
    let addr = parse_ton_address(input)?;
    Ok(TonAddressMetadata {
        raw: addr.to_raw_string(),
        bounceable: addr.to_friendly_string(true, false),
        non_bounceable: addr.to_friendly_string(false, false),
        testnet_bounceable: addr.to_friendly_string(true, true),
        workchain: addr.workchain,
        parsed_bounceable: addr.bounceable,
        parsed_testnet: addr.testnet,
    })
}

// ============================================================================
// Transfer Signing & BOC Construction
// ============================================================================

pub fn build_and_sign_transfer(
    seed: &[u8; 32],
    version: TonWalletVersion,
    workchain: i8,
    subwallet_id: u32,
    req: &TransferSignRequest,
    now_unix_secs: u32,
) -> Result<SignedTransferBoc, String> {
    let kp = keypair_from_seed(seed)?;
    let pubkey_slice = kp.public_key().as_ref();
    let pubkey: [u8; 32] = pubkey_slice
        .try_into()
        .map_err(|_| "Ed25519 public key length mismatch".to_string())?;
    let from_addr = derive_wallet_address(version, &pubkey, workchain, subwallet_id)?;
    let dest_addr = parse_ton_address(&req.to_address)?;
    let bounce = req.bounce.unwrap_or(dest_addr.bounceable);
    let send_mode = req.send_mode.unwrap_or(3);
    let valid_until = req.valid_until.unwrap_or_else(|| now_unix_secs.saturating_add(120));

    // Optional text comment body: op=0x00000000 + UTF-8 bytes
    let comment_trimmed = req.comment.as_deref().unwrap_or("").trim();
    let body_cell = if comment_trimmed.is_empty() {
        None
    } else {
        let raw_bytes = comment_trimmed.as_bytes();
        if raw_bytes.len() > 120 {
            return Err("Transfer comment exceeds single-cell inline limit (120 bytes)".to_string());
        }
        let mut b = CellBuilder::new();
        b.store_uint(0, 32)?;
        b.store_bytes(raw_bytes)?;
        Some(b.end_cell())
    };

    // CommonMsgInfoRelaxed::int_msg_info$0
    let mut int_msg = CellBuilder::new();
    int_msg.store_bit(false)?; // int_msg_info$0
    int_msg.store_bit(true)?; // ihr_disabled
    int_msg.store_bit(bounce)?; // bounce
    int_msg.store_bit(false)?; // bounced
    int_msg.store_address(None)?; // src = addr_none
    int_msg.store_address(Some(&dest_addr))?;
    int_msg.store_coins(req.amount_nano as u128)?; // value
    int_msg.store_bit(false)?; // extra_currencies = empty
    int_msg.store_coins(0)?; // ihr_fee
    int_msg.store_coins(0)?; // fwd_fee
    int_msg.store_uint(0, 64)?; // created_lt
    int_msg.store_uint(0, 32)?; // created_at
    int_msg.store_bit(false)?; // init:(Maybe ...) = 0
    if let Some(body) = body_cell {
        int_msg.store_bit(true)?; // body:(Either X ^X) = Right (^Cell)
        int_msg.store_ref(body)?;
    } else {
        int_msg.store_bit(false)?; // empty inline body
    }
    let internal_msg_cell = int_msg.end_cell();

    // Signing message per v3r2 / v4r2 wallet contract spec
    let mut signing = CellBuilder::new();
    signing.store_uint(subwallet_id as u64, 32)?;
    signing.store_uint(valid_until as u64, 32)?;
    signing.store_uint(req.seqno as u64, 32)?;
    if version == TonWalletVersion::V4R2 {
        signing.store_uint(0, 8)?; // op = 0 (simple transfer)
    }
    signing.store_uint(send_mode as u64, 8)?;
    signing.store_ref(internal_msg_cell)?;

    let signing_cell = signing.clone().end_cell();
    let signing_hash = signing_cell.hash();
    let sig = kp.sign(&signing_hash);
    let sig_bytes = sig.as_ref();

    // Verify immediately with ring before returning
    let verifier = UnparsedPublicKey::new(&ED25519, &pubkey);
    verifier
        .verify(&signing_hash, sig_bytes)
        .map_err(|_| "Ed25519 self-verification failed".to_string())?;

    let mut signed_body_b = CellBuilder::new();
    signed_body_b.store_bytes(sig_bytes)?;
    signed_body_b.store_builder(&signing)?;
    let signed_body = signed_body_b.end_cell();

    // External-in message envelope: ext_in_msg_info$10
    let mut ext = CellBuilder::new();
    ext.store_uint(2, 2)?; // ext_in_msg_info$10
    ext.store_address(None)?; // src = addr_none
    ext.store_address(Some(&from_addr))?; // dest = wallet address
    ext.store_coins(0)?; // import_fee = 0
    if req.seqno == 0 {
        let state_init = build_wallet_state_init(version, &pubkey, subwallet_id)?;
        ext.store_bit(true)?; // init = Just
        ext.store_bit(true)?; // Either = Right (^StateInit)
        ext.store_ref(state_init)?;
    } else {
        ext.store_bit(false)?; // init = Nothing
    }
    ext.store_bit(true)?; // body = Right (^Cell)
    ext.store_ref(signed_body)?;

    let ext_cell = ext.end_cell();
    let msg_hash = ext_cell.hash();
    let boc = ext_cell.to_boc()?;

    Ok(SignedTransferBoc {
        version: version.as_str().to_string(),
        from_address: from_addr.to_friendly_string(true, false),
        to_address: dest_addr.to_friendly_string(bounce, dest_addr.testnet),
        amount_nano: req.amount_nano,
        seqno: req.seqno,
        valid_until,
        send_mode,
        bounce,
        boc_base64: encode_base64_std(&boc),
        boc_hex: encode_hex(&boc),
        msg_hash_hex: encode_hex(&msg_hash),
        signing_hash_hex: encode_hex(&signing_hash),
        signature_hex: encode_hex(sig_bytes),
        signer_pubkey_hex: encode_hex(&pubkey),
        verified: true,
    })
}

pub fn verify_ed25519_signature(
    public_key: &[u8; 32],
    message_hash: &[u8],
    signature: &[u8],
) -> bool {
    UnparsedPublicKey::new(&ED25519, public_key)
        .verify(message_hash, signature)
        .is_ok()
}

// ============================================================================
// AES-256-GCM Encrypted Custody Lifecycle
// ============================================================================

fn custody_aad(account_id: &str) -> Vec<u8> {
    format!("guidegram:ton_wallet_v1:{account_id}").into_bytes()
}

pub fn derive_device_vault_key(
    hostname: &str,
    platform: &str,
    username: &str,
    domain: &str,
) -> Zeroizing<[u8; 32]> {
    let material = Zeroizing::new(format!("{hostname}:{platform}:{username}:{domain}"));
    Zeroizing::new(sha256_impl(material.as_bytes()))
}

pub fn seal_wallet_custody(
    vault_key: &[u8; 32],
    account_id: &str,
    mnemonic_raw: &str,
    passphrase: &str,
    version: TonWalletVersion,
    derivation_mode: DerivationMode,
    now_ms: i64,
) -> Result<SealedWalletRecord, String> {
    let words = normalize_mnemonic(mnemonic_raw)?;
    let seed = derive_seed_from_mnemonic(&words, passphrase, derivation_mode)?;
    let kp = keypair_from_seed(&seed)?;
    let pubkey: [u8; 32] = kp
        .public_key()
        .as_ref()
        .try_into()
        .map_err(|_| "Ed25519 public key length mismatch".to_string())?;
    let addr = derive_wallet_address(version, &pubkey, 0, DEFAULT_SUBWALLET_ID)?;

    let payload = CustodyPlaintextPayload {
        mnemonic: words.join(" "),
        passphrase: passphrase.to_string(),
        seed_hex: encode_hex(&*seed),
        derivation_mode: derivation_mode.as_str().to_string(),
        version: version.as_str().to_string(),
    };
    let plaintext = Zeroizing::new(
        serde_json::to_vec(&payload).map_err(|e| format!("Failed encoding custody payload: {e}"))?,
    );

    let mut nonce = [0u8; 12];
    getrandom::fill(&mut nonce).map_err(|e| format!("Nonce CSPRNG failed: {e}"))?;
    let aad = custody_aad(account_id);
    let (ct, tag) = aes256_gcm_encrypt_impl(vault_key, &nonce, &plaintext, &aad)?;
    let envelope = format!(
        "TON:GCM:{}:{}:{}",
        encode_hex(&nonce),
        encode_hex(&tag),
        encode_base64_std(&ct)
    );

    Ok(SealedWalletRecord {
        version: version.as_str().to_string(),
        derivation_mode: derivation_mode.as_str().to_string(),
        workchain: addr.workchain,
        subwallet_id: DEFAULT_SUBWALLET_ID,
        public_key_hex: encode_hex(&pubkey),
        address: addr.to_friendly_string(true, false),
        non_bounceable_address: addr.to_friendly_string(false, false),
        raw_address: addr.to_raw_string(),
        encrypted_envelope: envelope,
        created_at: now_ms,
        updated_at: now_ms,
    })
}

pub fn summarize_sealed_record(record: &SealedWalletRecord) -> LocalWalletSummary {
    LocalWalletSummary {
        initialized: true,
        version: record.version.clone(),
        derivation_mode: record.derivation_mode.clone(),
        workchain: record.workchain,
        subwallet_id: record.subwallet_id,
        public_key_hex: record.public_key_hex.clone(),
        address: record.address.clone(),
        non_bounceable_address: record.non_bounceable_address.clone(),
        raw_address: record.raw_address.clone(),
        custody: "aes256-gcm-sealed".to_string(),
        created_at: record.created_at,
        updated_at: record.updated_at,
    }
}

fn unseal_custody_payload(
    vault_key: &[u8; 32],
    account_id: &str,
    envelope: &str,
) -> Result<Zeroizing<CustodyPlaintextPayload>, String> {
    let rest = envelope
        .trim()
        .strip_prefix("TON:GCM:")
        .ok_or_else(|| "Malformed TON custody envelope".to_string())?;
    let parts: Vec<&str> = rest.split(':').collect();
    if parts.len() != 3 {
        return Err("Malformed TON custody envelope segments".to_string());
    }
    let nonce = decode_hex(parts[0])?;
    let tag = decode_hex(parts[1])?;
    let ct = decode_base64_std(parts[2])?;
    let aad = custody_aad(account_id);
    let pt = Zeroizing::new(aes256_gcm_decrypt_impl(vault_key, &nonce, &ct, &tag, &aad)?);
    let payload: CustodyPlaintextPayload = serde_json::from_slice(&pt)
        .map_err(|e| format!("Failed decoding TON custody payload: {e}"))?;
    Ok(Zeroizing::new(payload))
}

impl Zeroize for CustodyPlaintextPayload {
    fn zeroize(&mut self) {
        self.mnemonic.zeroize();
        self.passphrase.zeroize();
        self.seed_hex.zeroize();
        self.derivation_mode.zeroize();
        self.version.zeroize();
    }
}

pub fn sign_transfer_with_sealed_custody(
    vault_key: &[u8; 32],
    account_id: &str,
    record: &SealedWalletRecord,
    req: &TransferSignRequest,
    now_unix_secs: u32,
) -> Result<SignedTransferBoc, String> {
    let payload = unseal_custody_payload(vault_key, account_id, &record.encrypted_envelope)?;
    let seed_vec = Zeroizing::new(decode_hex(&payload.seed_hex)?);
    let mut seed32 = Zeroizing::new([0u8; 32]);
    if seed_vec.len() != 32 {
        return Err("Custody seed length mismatch".to_string());
    }
    seed32.copy_from_slice(&seed_vec);
    let version = TonWalletVersion::parse(Some(&record.version))?;
    build_and_sign_transfer(
        &seed32,
        version,
        record.workchain,
        record.subwallet_id,
        req,
        now_unix_secs,
    )
}

pub fn export_mnemonic_from_sealed_custody(
    vault_key: &[u8; 32],
    account_id: &str,
    record: &SealedWalletRecord,
) -> Result<Zeroizing<String>, String> {
    let payload = unseal_custody_payload(vault_key, account_id, &record.encrypted_envelope)?;
    Ok(Zeroizing::new(payload.mnemonic.clone()))
}

// ============================================================================
// CRC16-XMODEM, Hex & Base64 Helpers (Zero Extra Crate Dependencies)
// ============================================================================

pub fn crc16_xmodem(data: &[u8]) -> u16 {
    let mut crc: u16 = 0;
    for &b in data {
        crc ^= (b as u16) << 8;
        for _ in 0..8 {
            if (crc & 0x8000) != 0 {
                crc = (crc << 1) ^ 0x1021;
            } else {
                crc <<= 1;
            }
        }
    }
    crc
}

pub fn encode_hex(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for &b in bytes {
        out.push(HEX[(b >> 4) as usize] as char);
        out.push(HEX[(b & 0x0f) as usize] as char);
    }
    out
}

pub fn decode_hex(s: &str) -> Result<Vec<u8>, String> {
    let clean = s.trim().strip_prefix("0x").unwrap_or(s.trim());
    if clean.len() % 2 != 0 {
        return Err("Hex string must have even length".to_string());
    }
    let mut out = Vec::with_capacity(clean.len() / 2);
    for pair in clean.as_bytes().chunks_exact(2) {
        let hi = hex_nibble(pair[0])?;
        let lo = hex_nibble(pair[1])?;
        out.push((hi << 4) | lo);
    }
    Ok(out)
}

fn hex_nibble(b: u8) -> Result<u8, String> {
    match b {
        b'0'..=b'9' => Ok(b - b'0'),
        b'a'..=b'f' => Ok(b - b'a' + 10),
        b'A'..=b'F' => Ok(b - b'A' + 10),
        _ => Err(format!("Invalid hex character '{}'", b as char)),
    }
}

fn encode_base64_with_alphabet(bytes: &[u8], alphabet: &[u8; 64], pad: bool) -> String {
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as usize;
        let b1 = chunk.get(1).copied().unwrap_or(0) as usize;
        let b2 = chunk.get(2).copied().unwrap_or(0) as usize;
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(alphabet[(n >> 18) & 0x3f] as char);
        out.push(alphabet[(n >> 12) & 0x3f] as char);
        if chunk.len() > 1 {
            out.push(alphabet[(n >> 6) & 0x3f] as char);
        } else if pad {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(alphabet[n & 0x3f] as char);
        } else if pad {
            out.push('=');
        }
    }
    out
}

pub fn encode_base64_std(bytes: &[u8]) -> String {
    const STD: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    encode_base64_with_alphabet(bytes, STD, true)
}

pub fn encode_base64_url(bytes: &[u8]) -> String {
    const URL: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    encode_base64_with_alphabet(bytes, URL, false)
}

fn decode_base64_flex(input: &str) -> Result<Vec<u8>, String> {
    let s = input.trim().trim_end_matches('=');
    let mut out = Vec::with_capacity((s.len() * 3) / 4);
    let mut buf = 0u32;
    let mut bits = 0u8;
    for b in s.bytes() {
        if b.is_ascii_whitespace() {
            continue;
        }
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => return Err(format!("Invalid base64 character '{}'", b as char)),
        };
        buf = (buf << 6) | (val as u32);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xff) as u8);
        }
    }
    Ok(out)
}

pub fn decode_base64_std(input: &str) -> Result<Vec<u8>, String> {
    decode_base64_flex(input)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_bip39_wordlist_integrity_and_generation() {
        let words = bip39_wordlist();
        assert_eq!(words.len(), 2048);
        assert_eq!(words[0], "abandon");
        assert_eq!(words[2047], "zoo");

        let m24 = generate_ton_mnemonic(24).unwrap();
        assert_eq!(m24.len(), 24);
        let normalized = normalize_mnemonic(&m24.join(" ")).unwrap();
        assert_eq!(normalized.len(), 24);

        let m12 = generate_ton_mnemonic(12).unwrap();
        assert_eq!(m12.len(), 12);
    }

    #[test]
    fn test_official_wallet_code_hashes_and_address_derivation() {
        let v4_code = wallet_code_cell(TonWalletVersion::V4R2).unwrap();
        assert_eq!(
            encode_hex(&v4_code.hash()),
            "feb5ff6820e2ff0d9483e7e0d62c817d846789fb4ae580c878866d959dabd5c0"
        );

        let v3_code = wallet_code_cell(TonWalletVersion::V3R2).unwrap();
        assert_eq!(
            encode_hex(&v3_code.hash()),
            "84dafa449f98a6987789ba232358072bc0f76dc4524002a5d0918b9a75d2d599"
        );

        // Deterministic mnemonic -> Ed25519 -> v4r2 / v3r2 address roundtrip
        let test_words = normalize_mnemonic(
            "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art",
        )
        .unwrap();
        let seed_ton = derive_seed_from_mnemonic(&test_words, "", DerivationMode::Ton).unwrap();
        let kp = keypair_from_seed(&seed_ton).unwrap();
        let pubkey: [u8; 32] = kp.public_key().as_ref().try_into().unwrap();
        let addr_v4 = derive_wallet_address(TonWalletVersion::V4R2, &pubkey, 0, DEFAULT_SUBWALLET_ID).unwrap();
        let eq = addr_v4.to_friendly_string(true, false);
        let uq = addr_v4.to_friendly_string(false, false);
        assert!(eq.starts_with("EQ") && eq.len() == 48);
        assert!(uq.starts_with("UQ") && uq.len() == 48);

        let parsed_eq = parse_ton_address(&eq).unwrap();
        assert_eq!(parsed_eq.hash, addr_v4.hash);
        assert!(parsed_eq.bounceable);
        let parsed_uq = parse_ton_address(&uq).unwrap();
        assert_eq!(parsed_uq.hash, addr_v4.hash);
        assert!(!parsed_uq.bounceable);

        // Tampered CRC16 must be rejected
        let mut bad = eq.clone();
        let last = bad.pop().unwrap();
        bad.push(if last == 'A' { 'B' } else { 'A' });
        assert!(parse_ton_address(&bad).is_err());
    }

    #[test]
    fn test_boc_roundtrip_and_transfer_signing() {
        let test_words = normalize_mnemonic(
            "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art",
        )
        .unwrap();
        let seed = derive_seed_from_mnemonic(&test_words, "", DerivationMode::Bip39).unwrap();
        let kp = keypair_from_seed(&seed).unwrap();
        let pubkey: [u8; 32] = kp.public_key().as_ref().try_into().unwrap();
        let from = derive_wallet_address(TonWalletVersion::V4R2, &pubkey, 0, DEFAULT_SUBWALLET_ID).unwrap();
        let dest = from.to_friendly_string(false, false);

        let signed = build_and_sign_transfer(
            &seed,
            TonWalletVersion::V4R2,
            0,
            DEFAULT_SUBWALLET_ID,
            &TransferSignRequest {
                to_address: dest,
                amount_nano: 1_500_000_000,
                seqno: 0,
                valid_until: Some(1_800_000_000),
                comment: Some("Guidegram M9 TON".to_string()),
                bounce: Some(false),
                send_mode: Some(3),
            },
            1_799_999_900,
        )
        .unwrap();

        assert!(signed.verified);
        assert!(signed.boc_hex.starts_with("b5ee9c72"));
        assert!(signed.boc_base64.starts_with("te6cc"));

        // Deserialize BOC back and verify root hash matches msg_hash_hex
        let boc_bytes = decode_hex(&signed.boc_hex).unwrap();
        let roots = TonCell::from_boc(&boc_bytes).unwrap();
        assert_eq!(roots.len(), 1);
        assert_eq!(encode_hex(&roots[0].hash()), signed.msg_hash_hex);

        // Verify signature bytes against signing_hash
        let sig_bytes = decode_hex(&signed.signature_hex).unwrap();
        let signing_hash = decode_hex(&signed.signing_hash_hex).unwrap();
        assert!(verify_ed25519_signature(&pubkey, &signing_hash, &sig_bytes));
    }

    #[test]
    fn test_sealed_custody_aes_gcm_isolation_and_signing() {
        let vault_key = [0x42u8; 32];
        let words = generate_ton_mnemonic(24).unwrap().join(" ");
        let sealed = seal_wallet_custody(
            &vault_key,
            "acc_ton_test",
            &words,
            "",
            TonWalletVersion::V4R2,
            DerivationMode::Ton,
            1_700_000_000_000,
        )
        .unwrap();

        let summary = summarize_sealed_record(&sealed);
        let summary_json = serde_json::to_string(&summary).unwrap();
        assert!(!summary_json.contains(&words));
        assert!(!summary_json.contains("TON:GCM:"));

        let exported = export_mnemonic_from_sealed_custody(&vault_key, "acc_ton_test", &sealed).unwrap();
        assert_eq!(exported.as_str(), words);

        // Wrong account AAD must fail decryption
        assert!(export_mnemonic_from_sealed_custody(&vault_key, "other_acc", &sealed).is_err());

        let signed = sign_transfer_with_sealed_custody(
            &vault_key,
            "acc_ton_test",
            &sealed,
            &TransferSignRequest {
                to_address: summary.non_bounceable_address.clone(),
                amount_nano: 250_000_000,
                seqno: 1,
                valid_until: Some(1_800_000_100),
                comment: Some("hello".to_string()),
                bounce: Some(false),
                send_mode: Some(3),
            },
            1_800_000_000,
        )
        .unwrap();
        assert!(signed.verified);
        assert!(signed.boc_hex.starts_with("b5ee9c72"));
    }
}
