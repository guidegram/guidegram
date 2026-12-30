use guidegram_core::vault_crypto::{sha1_impl, sha256_impl};
use num_bigint::BigUint;
use rand::RngCore;
use serde::{Deserialize, Serialize};

pub const MIN_PRIME_BYTES: usize = 256;

/// RFC 3526 2048-bit MODP Group 14 safe prime (big-endian bytes).
const GROUP14_PRIME_HEX: &str = concat!(
    "FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD1",
    "29024E088A67CC74020BBEA63B139B22514A08798E3404DD",
    "EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245",
    "E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED",
    "EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3D",
    "C2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F",
    "83655D23DCA3AD961C62F356208552BB9ED529077096966D",
    "670C354E4ABC9804F1746C08CA18217C32905E462E36CE3B",
    "E39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9",
    "DE2BCBF6955817183995497CEA956AE515D2261898FA0510",
    "15728E5A8AACAA68FFFFFFFFFFFFFFFF"
);

const TELEGRAM_EMOJI_POOL: &[&str] = &[
    "👻", "👂", "👀", "👃", "👄", "👅", "👑", "👒", "👓", "👔", "👕", "👖", "👗", "👘", "👙", "👠",
    "👡", "👢", "👞", "👟", "👜", "👝", "👛", "💼", "💄", "💍", "💎", "🍵", "🍶", "🍺", "🍻", "🍸",
    "🍹", "🍴", "🍨", "🍧", "🍦", "🍩", "🍰", "🍪", "🍫", "🍬", "🍭", "🍮", "🍯", "🍳", "🍔", "🍟",
    "🍝", "🍕", "🍖", "🍗", "🍜", "🍞", "🍠", "🍡", "🍢", "🍣", "🍤", "🍥", "🍙", "🍘", "🍚", "🍎",
    "🍊", "🍓", "🍉", "🍅", "🍆", "🍈", "🍍", "🍇", "🍑", "🍐", "🍌", "🍋", "🍒", "🍏", "🍄", "🌰",
    "🌱", "🌴", "🌵", "🌷", "🌸", "🌹", "🌺", "🌻", "🌼", "🌽", "🌾", "🌿", "🍀", "🍁", "🍂", "🍃",
    "🐚", "🐸", "🐊", "🐙", "🐌", "🐛", "🐜", "🐝", "🐞", "🐟", "🐠", "🐡", "🐢", "🐣", "🐤", "🐥",
    "🐦", "🐧", "🐨", "🐩", "🐪", "🐫", "🐬", "🐭", "🐮", "🐯", "🐰", "🐱", "🐲", "🐳", "🐴", "🐵",
    "🐶", "🐷", "🐗", "🐺", "🐻", "🐼", "🦊", "🦁", "🦉", "🦄", "🦅", "🦆", "🦇", "🦈", "🦎", "🚗",
    "🚕", "🚙", "🚌", "🚎", "🏎", "🚓", "🚑", "🚒", "🚐", "🚚", "🚛", "🚜", "🛵", "🚲", "🛴", "🚨",
    "🚔", "🚍", "🚘", "🚖", "🚡", "🚠", "🚟", "🚃", "🚋", "🚞", "🚝", "🚄", "🚅", "🚈", "🚂", "🚆",
    "🚇", "🚊", "🚁", "🛩", "✈", "🛫", "🛬", "🚀", "🛰", "🚢", "🛥", "🚤", "⛵", "⚓",
];

#[derive(Debug, Clone)]
pub struct DhKeyPair {
    pub private_key: Vec<u8>,
    pub public_key: Vec<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VisualFingerprint {
    pub hex_formatted: String,
    pub emojis: Vec<String>,
    pub identicon_matrix: Vec<Vec<bool>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SecretChatAuthKeyDetails {
    pub auth_key: Vec<u8>,
    pub fingerprint: i64,
    pub fingerprint_hex: String,
    pub visual_fingerprint: VisualFingerprint,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConferenceFingerprintDetails {
    pub call_id: String,
    pub epoch: u32,
    pub participant_count: usize,
    pub fingerprint: i64,
    pub fingerprint_hex: String,
    pub visual_fingerprint: VisualFingerprint,
    pub engine: String,
    pub external_block_note: String,
}

pub struct SecretChatCrypto;

impl SecretChatCrypto {
    pub fn get_standard_group14_prime() -> Vec<u8> {
        hex::decode(GROUP14_PRIME_HEX).expect("static RFC 3526 Group 14 prime hex is valid")
    }

    pub fn validate_dh_params(prime: &[u8], g: u32) -> Result<(), String> {
        if prime.len() < MIN_PRIME_BYTES {
            return Err(format!(
                "Prime length ({} bits) is less than required 2048 bits",
                prime.len() * 8
            ));
        }
        if !(2..=7).contains(&g) {
            return Err(format!("Generator g ({g}) is outside standard range [2, 7]"));
        }
        if prime.last().copied().unwrap_or(0) & 1 == 0 {
            return Err("Prime candidate is an even integer".to_string());
        }
        if prime[0] == 0 {
            return Err("Prime buffer contains leading zero byte diminishing bit length".to_string());
        }
        Ok(())
    }

    pub fn validate_public_key(public_key: &[u8], prime: &[u8]) -> Result<(), String> {
        if public_key.is_empty() || prime.is_empty() {
            return Err("Public key and prime must be non-empty".to_string());
        }
        let pub_big = BigUint::from_bytes_be(public_key);
        let prime_big = BigUint::from_bytes_be(prime);
        let one = BigUint::from(1u8);

        if pub_big <= one {
            return Err("Public key is less than or equal to 1".to_string());
        }
        if prime_big <= &one + &one || pub_big >= &prime_big - &one {
            return Err("Public key is greater than or equal to prime - 1".to_string());
        }

        let bit_len = prime.len() * 8;
        let safety_margin_bits = 64usize;
        let shift = bit_len.saturating_sub(safety_margin_bits).max(1);
        let min_threshold = &one << shift;
        if prime_big <= min_threshold {
            return Err("Prime too small for MTProto safety margin".to_string());
        }
        let max_threshold = &prime_big - &min_threshold;

        if pub_big < min_threshold || pub_big > max_threshold {
            return Err(format!(
                "Public key fails MTProto safety margin [2^(bitLen-{safety_margin_bits}), prime - 2^(bitLen-{safety_margin_bits})]"
            ));
        }

        Ok(())
    }

    pub fn generate_dh_keypair(prime: &[u8], g: u32) -> Result<DhKeyPair, String> {
        Self::validate_dh_params(prime, g)?;
        let prime_big = BigUint::from_bytes_be(prime);
        let g_big = BigUint::from(g);
        let two = BigUint::from(2u8);
        let modulus_sub = &prime_big - &two;

        for _ in 0..16 {
            let mut priv_bytes = vec![0u8; prime.len()];
            rand::thread_rng().fill_bytes(&mut priv_bytes);
            let a_big = (BigUint::from_bytes_be(&priv_bytes) % &modulus_sub) + &two;
            let pub_big = g_big.modpow(&a_big, &prime_big);
            let pub_bytes = pad_be_bytes(&pub_big.to_bytes_be(), prime.len());
            if Self::validate_public_key(&pub_bytes, prime).is_ok() {
                let priv_padded = pad_be_bytes(&a_big.to_bytes_be(), prime.len());
                return Ok(DhKeyPair {
                    private_key: priv_padded,
                    public_key: pub_bytes,
                });
            }
        }
        Err("Failed to generate valid DH keypair within safety bounds".to_string())
    }

    pub fn compute_shared_key(
        private_key: &[u8],
        peer_public_key: &[u8],
        prime: &[u8],
    ) -> Result<Vec<u8>, String> {
        Self::validate_public_key(peer_public_key, prime)?;
        if private_key.is_empty() {
            return Err("Private key must be non-empty".to_string());
        }
        let prime_big = BigUint::from_bytes_be(prime);
        let peer_pub_big = BigUint::from_bytes_be(peer_public_key);
        let priv_big = BigUint::from_bytes_be(private_key);
        let shared_big = peer_pub_big.modpow(&priv_big, &prime_big);
        Ok(pad_be_bytes(&shared_big.to_bytes_be(), prime.len()))
    }

    pub fn compute_key_fingerprint(auth_key: &[u8]) -> Result<(i64, String), String> {
        if auth_key.len() < 16 {
            return Err("authKey must be at least 16 bytes".to_string());
        }
        let hash = sha1_impl(auth_key);
        let lower_bytes: [u8; 8] = hash[12..20]
            .try_into()
            .map_err(|_| "SHA-1 slice length mismatch".to_string())?;
        let fp_i64 = i64::from_be_bytes(lower_bytes);
        let fp_u64 = u64::from_be_bytes(lower_bytes);
        Ok((fp_i64, format!("{fp_u64:016x}")))
    }

    pub fn compute_visual_details(auth_key: &[u8]) -> Result<VisualFingerprint, String> {
        if auth_key.len() < 16 {
            return Err("authKey must be at least 16 bytes".to_string());
        }
        let sha1 = sha1_impl(auth_key);
        let sha256 = sha256_impl(auth_key);

        let hex_full = hex::encode(&sha256[0..8]);
        let hex_formatted = format!(
            "{} {} {} {}",
            &hex_full[0..4],
            &hex_full[4..8],
            &hex_full[8..12],
            &hex_full[12..16]
        );

        let mut emojis = Vec::with_capacity(4);
        for &b in &sha1[0..4] {
            let idx = (b as usize) % TELEGRAM_EMOJI_POOL.len();
            emojis.push(TELEGRAM_EMOJI_POOL[idx].to_string());
        }

        let mut identicon_matrix = Vec::with_capacity(8);
        for &byte_val in &sha256[0..8] {
            let mut row = Vec::with_capacity(8);
            for col in 0..8 {
                row.push(((byte_val >> (7 - col)) & 1) == 1);
            }
            identicon_matrix.push(row);
        }

        Ok(VisualFingerprint {
            hex_formatted,
            emojis,
            identicon_matrix,
        })
    }

    pub fn compute_auth_key_and_fingerprint(
        auth_key: &[u8],
    ) -> Result<SecretChatAuthKeyDetails, String> {
        let (fingerprint, fingerprint_hex) = Self::compute_key_fingerprint(auth_key)?;
        let visual_fingerprint = Self::compute_visual_details(auth_key)?;
        Ok(SecretChatAuthKeyDetails {
            auth_key: auth_key.to_vec(),
            fingerprint,
            fingerprint_hex,
            visual_fingerprint,
        })
    }

    pub fn generate_phone_call_commitment(g_a: &[u8]) -> Result<(Vec<u8>, [u8; 32]), String> {
        if g_a.is_empty() {
            return Err("gA must be non-empty".to_string());
        }
        let g_a_hash = sha256_impl(g_a);
        Ok((g_a.to_vec(), g_a_hash))
    }

    /// Computes a deterministic conference E2E verification fingerprint & 4-emoji SAS
    /// across canonicalized participant public keys and epoch state.
    /// Note: Native C++ `tde2e` (`tdlib/td -DTD_E2E_ONLY=ON`) shared-library linking is
    /// externally blocked in this repository; this pure-Rust helper provides verifiable
    /// conference fingerprint & emoji verification.
    pub fn compute_conference_fingerprint(
        call_id: &str,
        participant_keys_hex: &[String],
        epoch: u32,
        block_commitment_hex: Option<&str>,
    ) -> Result<ConferenceFingerprintDetails, String> {
        let clean_call_id = call_id.trim();
        if clean_call_id.is_empty() {
            return Err("callId must be non-empty for conference E2E fingerprint".to_string());
        }

        let mut normalized_keys: Vec<Vec<u8>> = Vec::with_capacity(participant_keys_hex.len());
        for raw in participant_keys_hex {
            let trimmed = raw
                .trim()
                .strip_prefix("0x")
                .or_else(|| raw.trim().strip_prefix("0X"))
                .unwrap_or(raw.trim());
            if trimmed.is_empty() {
                continue;
            }
            let bytes = hex::decode(trimmed)
                .map_err(|e| format!("Invalid participant public key hex: {e}"))?;
            if bytes.len() < 16 {
                return Err("Participant public key must be at least 16 bytes".to_string());
            }
            normalized_keys.push(bytes);
        }

        if normalized_keys.is_empty() {
            return Err("At least one participant key is required for conference E2E fingerprint".to_string());
        }

        normalized_keys.sort();
        normalized_keys.dedup();

        let mut transcript = Vec::with_capacity(128 + normalized_keys.len() * 34);
        transcript.extend_from_slice(b"guidegram:conference-e2e-v1:");
        transcript.extend_from_slice(&(clean_call_id.len() as u32).to_be_bytes());
        transcript.extend_from_slice(clean_call_id.as_bytes());
        transcript.extend_from_slice(&epoch.to_be_bytes());

        if let Some(commit_hex) = block_commitment_hex.map(str::trim).filter(|s| !s.is_empty()) {
            let clean_commit = commit_hex
                .strip_prefix("0x")
                .or_else(|| commit_hex.strip_prefix("0X"))
                .unwrap_or(commit_hex);
            let commit_bytes = hex::decode(clean_commit)
                .map_err(|e| format!("Invalid blockCommitmentHex: {e}"))?;
            transcript.extend_from_slice(&(commit_bytes.len() as u32).to_be_bytes());
            transcript.extend_from_slice(&commit_bytes);
        } else {
            transcript.extend_from_slice(&0u32.to_be_bytes());
        }

        transcript.extend_from_slice(&(normalized_keys.len() as u32).to_be_bytes());
        for key in &normalized_keys {
            transcript.extend_from_slice(&(key.len() as u32).to_be_bytes());
            transcript.extend_from_slice(key);
        }

        let conference_root = sha256_impl(&transcript);
        let details = Self::compute_auth_key_and_fingerprint(&conference_root)?;
        Ok(ConferenceFingerprintDetails {
            call_id: clean_call_id.to_string(),
            epoch,
            participant_count: normalized_keys.len(),
            fingerprint: details.fingerprint,
            fingerprint_hex: details.fingerprint_hex,
            visual_fingerprint: details.visual_fingerprint,
            engine: "pure-rust-e2e-fingerprint".to_string(),
            external_block_note: "Native C++ tde2e shared-library linking is externally blocked (missing TDLib C++ toolchain/sources); using pure-Rust conference key-fingerprint verification.".to_string(),
        })
    }
}

fn pad_be_bytes(bytes: &[u8], target_len: usize) -> Vec<u8> {
    if bytes.len() == target_len {
        return bytes.to_vec();
    }
    if bytes.len() > target_len {
        return bytes[bytes.len() - target_len..].to_vec();
    }
    let mut padded = vec![0u8; target_len];
    let offset = target_len - bytes.len();
    padded[offset..].copy_from_slice(bytes);
    padded
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_dh_group14_validation_small_subgroup_and_fingerprint() {
        let prime = SecretChatCrypto::get_standard_group14_prime();
        assert_eq!(prime.len(), 256);
        assert!(SecretChatCrypto::validate_dh_params(&prime, 3).is_ok());
        assert!(SecretChatCrypto::validate_dh_params(&prime[..128], 3).is_err());
        assert!(SecretChatCrypto::validate_dh_params(&prime, 99).is_err());

        // Reject small subgroup public keys (1, 2, prime - 1)
        assert!(SecretChatCrypto::validate_public_key(&[1u8], &prime).is_err());
        assert!(SecretChatCrypto::validate_public_key(&[2u8], &prime).is_err());
        let mut prime_minus_1 = prime.clone();
        prime_minus_1[255] -= 1;
        assert!(SecretChatCrypto::validate_public_key(&prime_minus_1, &prime).is_err());

        // Full DH key exchange roundtrip
        let kp_a = SecretChatCrypto::generate_dh_keypair(&prime, 3).unwrap();
        let kp_b = SecretChatCrypto::generate_dh_keypair(&prime, 3).unwrap();
        assert!(SecretChatCrypto::validate_public_key(&kp_a.public_key, &prime).is_ok());
        assert!(SecretChatCrypto::validate_public_key(&kp_b.public_key, &prime).is_ok());

        let shared_a = SecretChatCrypto::compute_shared_key(&kp_a.private_key, &kp_b.public_key, &prime).unwrap();
        let shared_b = SecretChatCrypto::compute_shared_key(&kp_b.private_key, &kp_a.public_key, &prime).unwrap();
        assert_eq!(shared_a, shared_b);
        assert_eq!(shared_a.len(), 256);

        let details = SecretChatCrypto::compute_auth_key_and_fingerprint(&shared_a).unwrap();
        assert_eq!(details.fingerprint_hex.len(), 16);
        assert_eq!(details.visual_fingerprint.emojis.len(), 4);
        assert_eq!(details.visual_fingerprint.identicon_matrix.len(), 8);
    }

    #[test]
    fn test_conference_fingerprint_order_invariant_and_epoch_sensitive() {
        let k1 = "01".repeat(32);
        let k2 = "02".repeat(32);
        let k3 = "03".repeat(32);

        let fp_ab = SecretChatCrypto::compute_conference_fingerprint(
            "call_999",
            &[k1.clone(), k2.clone()],
            1,
            Some(&"aa".repeat(32)),
        )
        .unwrap();
        let fp_ba = SecretChatCrypto::compute_conference_fingerprint(
            "call_999",
            &[k2.clone(), k1.clone(), k1.clone()],
            1,
            Some(&"aa".repeat(32)),
        )
        .unwrap();

        assert_eq!(fp_ab.fingerprint_hex, fp_ba.fingerprint_hex);
        assert_eq!(fp_ab.visual_fingerprint.emojis, fp_ba.visual_fingerprint.emojis);
        assert_eq!(fp_ab.participant_count, 2);

        let fp_epoch2 = SecretChatCrypto::compute_conference_fingerprint(
            "call_999",
            &[k1.clone(), k2.clone()],
            2,
            Some(&"aa".repeat(32)),
        )
        .unwrap();
        assert_ne!(fp_ab.fingerprint_hex, fp_epoch2.fingerprint_hex);

        let fp_abc = SecretChatCrypto::compute_conference_fingerprint(
            "call_999",
            &[k1, k2, k3],
            1,
            Some(&"aa".repeat(32)),
        )
        .unwrap();
        assert_ne!(fp_ab.fingerprint_hex, fp_abc.fingerprint_hex);
    }
}
