use blake2::digest::consts::{
    U1, U10, U11, U12, U13, U14, U15, U16, U17, U18, U19, U2, U20, U21, U22, U23, U24, U25, U26,
    U27, U28, U29, U3, U30, U31, U32, U4, U5, U6, U7, U8, U9,
};
use blake2::digest::{FixedOutput, Update};
use blake2::Blake2sMac;
use chacha20poly1305::aead::{Aead, Payload};
use chacha20poly1305::{ChaCha20Poly1305, Key, KeyInit, Nonce};
#[cfg(feature = "napi")]
use napi::bindgen_prelude::*;
#[cfg(feature = "napi")]
use napi_derive::napi;
use x25519_dalek::{PublicKey, StaticSecret};
use zeroize::Zeroize;

#[cfg(feature = "napi")]
#[napi(object)]
pub struct X25519Keypair {
    pub private_key: Buffer,
    pub public_key: Buffer,
}

macro_rules! blake2s_out_len {
    ($input:expr, $key:expr, $out_len:expr, $($n:expr => $u:ty),+ $(,)?) => {
        match $out_len {
            $(
                $n => {
                    let mut mac = Blake2sMac::<$u>::new_with_salt_and_personal($key, &[], &[])
                        .map_err(|e| format!("blake2s init failed: {e}"))?;
                    Update::update(&mut mac, $input);
                    Ok(mac.finalize_fixed().to_vec())
                }
            )+
            _ => Err(format!("blake2s out_len must be 1..=32, got {}", $out_len)),
        }
    };
}

pub fn blake2s_impl(
    input: &[u8],
    key: Option<&[u8]>,
    out_len: usize,
) -> std::result::Result<Vec<u8>, String> {
    let effective_key = key.filter(|k| !k.is_empty());
    if let Some(k) = effective_key {
        if k.len() > 32 {
            return Err(format!("blake2s key length must be <= 32, got {}", k.len()));
        }
    }

    blake2s_out_len!(
        input,
        effective_key,
        out_len,
        1 => U1, 2 => U2, 3 => U3, 4 => U4, 5 => U5, 6 => U6, 7 => U7, 8 => U8,
        9 => U9, 10 => U10, 11 => U11, 12 => U12, 13 => U13, 14 => U14, 15 => U15, 16 => U16,
        17 => U17, 18 => U18, 19 => U19, 20 => U20, 21 => U21, 22 => U22, 23 => U23, 24 => U24,
        25 => U25, 26 => U26, 27 => U27, 28 => U28, 29 => U29, 30 => U30, 31 => U31, 32 => U32,
    )
}

pub fn x25519_keypair_impl() -> std::result::Result<([u8; 32], [u8; 32]), String> {
    let mut raw_priv = [0u8; 32];
    getrandom::fill(&mut raw_priv).map_err(|e| format!("CSPRNG failed: {e}"))?;
    let secret = StaticSecret::from(raw_priv);
    raw_priv.zeroize();
    let public = PublicKey::from(&secret);
    let priv_bytes = secret.to_bytes();
    let pub_bytes = public.to_bytes();
    Ok((priv_bytes, pub_bytes))
}

pub fn x25519_shared_secret_impl(
    private_key: &[u8],
    public_key: &[u8],
) -> std::result::Result<[u8; 32], String> {
    if private_key.len() != 32 {
        return Err(format!(
            "X25519 private_key must be 32 bytes, got {}",
            private_key.len()
        ));
    }
    if public_key.len() != 32 {
        return Err(format!(
            "X25519 public_key must be 32 bytes, got {}",
            public_key.len()
        ));
    }

    let mut priv_arr = [0u8; 32];
    priv_arr.copy_from_slice(private_key);
    let mut pub_arr = [0u8; 32];
    pub_arr.copy_from_slice(public_key);

    let secret = StaticSecret::from(priv_arr);
    priv_arr.zeroize();

    let public = PublicKey::from(pub_arr);
    pub_arr.zeroize();

    let shared = secret.diffie_hellman(&public);
    Ok(shared.to_bytes())
}

pub fn chacha20_poly1305_seal_impl(
    key: &[u8],
    nonce: &[u8],
    plaintext: &[u8],
    aad: &[u8],
) -> std::result::Result<Vec<u8>, String> {
    let key_arr: [u8; 32] = key
        .try_into()
        .map_err(|_| format!("ChaCha20-Poly1305 key must be 32 bytes, got {}", key.len()))?;
    let nonce_arr: [u8; 12] = nonce
        .try_into()
        .map_err(|_| format!("ChaCha20-Poly1305 nonce must be 12 bytes, got {}", nonce.len()))?;

    let mut key_typed = Key::from(key_arr);
    let cipher = ChaCha20Poly1305::new(&key_typed);
    key_typed.zeroize();

    let nonce_typed = Nonce::from(nonce_arr);
    cipher
        .encrypt(&nonce_typed, Payload { msg: plaintext, aad })
        .map_err(|_| "ChaCha20-Poly1305 encryption failed".to_string())
}

pub fn chacha20_poly1305_open_impl(
    key: &[u8],
    nonce: &[u8],
    ciphertext: &[u8],
    aad: &[u8],
) -> std::result::Result<Vec<u8>, String> {
    let key_arr: [u8; 32] = key
        .try_into()
        .map_err(|_| format!("ChaCha20-Poly1305 key must be 32 bytes, got {}", key.len()))?;
    let nonce_arr: [u8; 12] = nonce
        .try_into()
        .map_err(|_| format!("ChaCha20-Poly1305 nonce must be 12 bytes, got {}", nonce.len()))?;
    if ciphertext.len() < 16 {
        return Err("ChaCha20-Poly1305 ciphertext too short for 16-byte tag".to_string());
    }

    let mut key_typed = Key::from(key_arr);
    let cipher = ChaCha20Poly1305::new(&key_typed);
    key_typed.zeroize();

    let nonce_typed = Nonce::from(nonce_arr);
    cipher
        .decrypt(&nonce_typed, Payload { msg: ciphertext, aad })
        .map_err(|_| "ChaCha20-Poly1305 authentication failed".to_string())
}

#[cfg(feature = "napi")]
#[napi(js_name = "blake2s")]
pub fn blake2s(input: Buffer, key: Option<Buffer>, out_len: Option<u32>) -> Result<Buffer> {
    let out_len = out_len.unwrap_or(32) as usize;
    let res = blake2s_impl(&input, key.as_deref(), out_len).map_err(Error::from_reason)?;
    Ok(Buffer::from(res))
}

#[cfg(feature = "napi")]
#[napi]
pub fn x25519_keypair() -> Result<X25519Keypair> {
    let (mut priv_bytes, pub_bytes) = x25519_keypair_impl().map_err(Error::from_reason)?;
    let out = X25519Keypair {
        private_key: Buffer::from(priv_bytes.to_vec()),
        public_key: Buffer::from(pub_bytes.to_vec()),
    };
    priv_bytes.zeroize();
    Ok(out)
}

#[cfg(feature = "napi")]
#[napi]
pub fn x25519_shared_secret(private_key: Buffer, public_key: Buffer) -> Result<Buffer> {
    let mut shared =
        x25519_shared_secret_impl(&private_key, &public_key).map_err(Error::from_reason)?;
    let buf = Buffer::from(shared.to_vec());
    shared.zeroize();
    Ok(buf)
}

#[cfg(feature = "napi")]
#[napi]
pub fn chacha20_poly1305_seal(
    key: Buffer,
    nonce: Buffer,
    plaintext: Buffer,
    aad: Option<Buffer>,
) -> Result<Buffer> {
    let aad_slice = aad.as_deref().unwrap_or(&[]);
    let out = chacha20_poly1305_seal_impl(&key, &nonce, &plaintext, aad_slice)
        .map_err(Error::from_reason)?;
    Ok(Buffer::from(out))
}

#[cfg(feature = "napi")]
#[napi]
pub fn chacha20_poly1305_open(
    key: Buffer,
    nonce: Buffer,
    ciphertext: Buffer,
    aad: Option<Buffer>,
) -> Result<Buffer> {
    let aad_slice = aad.as_deref().unwrap_or(&[]);
    let out = chacha20_poly1305_open_impl(&key, &nonce, &ciphertext, aad_slice)
        .map_err(Error::from_reason)?;
    Ok(Buffer::from(out))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_blake2s_rfc7693_empty_and_keyed() {
        let empty = blake2s_impl(b"", None, 32).unwrap();
        assert_eq!(
            hex_encode(&empty),
            "69217a3079908094e11121d042354a7c1f55b6482ca1a51e1b250dfd1ed0eef9"
        );
        let mac1 = blake2s_impl(b"wireguard", Some(&[0x42u8; 32]), 16).unwrap();
        assert_eq!(mac1.len(), 16);
        assert!(blake2s_impl(b"x", None, 0).is_err());
        assert!(blake2s_impl(b"x", Some(&[1u8; 33]), 32).is_err());
    }

    #[test]
    fn test_x25519_dh_and_chacha_roundtrip() {
        let (priv_a, pub_a) = x25519_keypair_impl().unwrap();
        let (priv_b, pub_b) = x25519_keypair_impl().unwrap();
        let ss1 = x25519_shared_secret_impl(&priv_a, &pub_b).unwrap();
        let ss2 = x25519_shared_secret_impl(&priv_b, &pub_a).unwrap();
        assert_eq!(ss1, ss2);

        let nonce = [0u8; 12];
        let ct = chacha20_poly1305_seal_impl(&ss1, &nonce, b"warp payload", b"aad").unwrap();
        let pt = chacha20_poly1305_open_impl(&ss2, &nonce, &ct, b"aad").unwrap();
        assert_eq!(pt, b"warp payload");
        assert!(chacha20_poly1305_open_impl(&ss2, &nonce, &ct, b"wrong").is_err());
        assert!(chacha20_poly1305_open_impl(&[0u8; 16], &nonce, &ct, b"aad").is_err());
    }

    fn hex_encode(bytes: &[u8]) -> String {
        bytes.iter().map(|b| format!("{b:02x}")).collect()
    }
}
