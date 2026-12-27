use aes_gcm::aead::{AeadInOut, KeyInit};
use aes_gcm::{Aes256Gcm, Key, Nonce, Tag};
#[cfg(feature = "napi")]
use napi::bindgen_prelude::*;
#[cfg(feature = "napi")]
use napi_derive::napi;
use pbkdf2::pbkdf2_hmac;
use sha1::{Digest as Sha1Digest, Sha1};
use sha2::Sha256;
use zeroize::Zeroize;

#[cfg(feature = "napi")]
#[napi(object)]
pub struct Aes256GcmEncryptResult {
    pub ciphertext: Buffer,
    pub tag: Buffer,
}

pub fn aes256_gcm_encrypt_impl(
    key: &[u8],
    nonce: &[u8],
    plaintext: &[u8],
    aad: &[u8],
) -> std::result::Result<(Vec<u8>, [u8; 16]), String> {
    let key_arr: [u8; 32] = key
        .try_into()
        .map_err(|_| format!("AES-256-GCM key must be 32 bytes, got {}", key.len()))?;
    let nonce_arr: [u8; 12] = nonce
        .try_into()
        .map_err(|_| format!("AES-256-GCM nonce must be 12 bytes, got {}", nonce.len()))?;

    let mut key_typed = Key::<Aes256Gcm>::from(key_arr);
    let cipher = Aes256Gcm::new(&key_typed);
    key_typed.zeroize();

    let mut buf = plaintext.to_vec();
    let nonce_typed = Nonce::from(nonce_arr);
    let tag = cipher
        .encrypt_inout_detached(&nonce_typed, aad, buf.as_mut_slice().into())
        .map_err(|_| "AES-256-GCM encryption failed".to_string())?;

    let mut tag_bytes = [0u8; 16];
    tag_bytes.copy_from_slice(&tag);
    Ok((buf, tag_bytes))
}

pub fn aes256_gcm_decrypt_impl(
    key: &[u8],
    nonce: &[u8],
    ciphertext: &[u8],
    tag: &[u8],
    aad: &[u8],
) -> std::result::Result<Vec<u8>, String> {
    let key_arr: [u8; 32] = key
        .try_into()
        .map_err(|_| format!("AES-256-GCM key must be 32 bytes, got {}", key.len()))?;
    let nonce_arr: [u8; 12] = nonce
        .try_into()
        .map_err(|_| format!("AES-256-GCM nonce must be 12 bytes, got {}", nonce.len()))?;
    let tag_arr: [u8; 16] = tag
        .try_into()
        .map_err(|_| format!("AES-256-GCM tag must be 16 bytes, got {}", tag.len()))?;

    let mut key_typed = Key::<Aes256Gcm>::from(key_arr);
    let cipher = Aes256Gcm::new(&key_typed);
    key_typed.zeroize();

    let mut buf = ciphertext.to_vec();
    let nonce_typed = Nonce::from(nonce_arr);
    let tag_typed = Tag::from(tag_arr);
    if cipher
        .decrypt_inout_detached(&nonce_typed, aad, buf.as_mut_slice().into(), &tag_typed)
        .is_err()
    {
        buf.zeroize();
        return Err("AES-256-GCM authentication failed".to_string());
    }
    Ok(buf)
}

pub fn pbkdf2_sha256_impl(
    password: &[u8],
    salt: &[u8],
    iterations: u32,
    key_len: usize,
) -> std::result::Result<Vec<u8>, String> {
    if iterations == 0 {
        return Err("PBKDF2 iterations must be >= 1".to_string());
    }
    if key_len == 0 || key_len > 1024 * 1024 {
        return Err(format!("PBKDF2 key_len out of range: {key_len}"));
    }
    let mut out = vec![0u8; key_len];
    pbkdf2_hmac::<Sha256>(password, salt, iterations, &mut out);
    Ok(out)
}

pub fn sha256_impl(data: &[u8]) -> [u8; 32] {
    let digest = Sha256::digest(data);
    let mut out = [0u8; 32];
    out.copy_from_slice(&digest);
    out
}

pub fn sha1_impl(data: &[u8]) -> [u8; 20] {
    let digest = Sha1::digest(data);
    let mut out = [0u8; 20];
    out.copy_from_slice(&digest);
    out
}

#[cfg(feature = "napi")]
#[napi]
pub fn aes256_gcm_encrypt(
    key: Buffer,
    nonce: Buffer,
    plaintext: Buffer,
    aad: Option<Buffer>,
) -> Result<Aes256GcmEncryptResult> {
    let aad_slice = aad.as_deref().unwrap_or(&[]);
    let (ct, tag) = aes256_gcm_encrypt_impl(&key, &nonce, &plaintext, aad_slice)
        .map_err(Error::from_reason)?;
    Ok(Aes256GcmEncryptResult {
        ciphertext: Buffer::from(ct),
        tag: Buffer::from(tag.to_vec()),
    })
}

#[cfg(feature = "napi")]
#[napi]
pub fn aes256_gcm_decrypt(
    key: Buffer,
    nonce: Buffer,
    ciphertext: Buffer,
    tag: Buffer,
    aad: Option<Buffer>,
) -> Result<Buffer> {
    let aad_slice = aad.as_deref().unwrap_or(&[]);
    let pt = aes256_gcm_decrypt_impl(&key, &nonce, &ciphertext, &tag, aad_slice)
        .map_err(Error::from_reason)?;
    Ok(Buffer::from(pt))
}

#[cfg(feature = "napi")]
#[napi]
pub fn pbkdf2_sha256(
    password: Buffer,
    salt: Buffer,
    iterations: u32,
    key_len: u32,
) -> Result<Buffer> {
    let out = pbkdf2_sha256_impl(&password, &salt, iterations, key_len as usize)
        .map_err(Error::from_reason)?;
    Ok(Buffer::from(out))
}

#[cfg(feature = "napi")]
#[napi]
pub fn sha256(data: Buffer) -> Buffer {
    let digest = Sha256::digest(&data);
    Buffer::from(digest.to_vec())
}

#[cfg(feature = "napi")]
#[napi]
pub fn sha1(data: Buffer) -> Buffer {
    let digest = Sha1::digest(&data);
    Buffer::from(digest.to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_aes_gcm_roundtrip_and_tamper() {
        let key = [0x11u8; 32];
        let nonce = [0x22u8; 12];
        let (ct, tag) = aes256_gcm_encrypt_impl(&key, &nonce, b"secret session", b"acct1").unwrap();
        let pt = aes256_gcm_decrypt_impl(&key, &nonce, &ct, &tag, b"acct1").unwrap();
        assert_eq!(pt, b"secret session");

        let mut bad_tag = tag;
        bad_tag[0] ^= 0xff;
        assert!(aes256_gcm_decrypt_impl(&key, &nonce, &ct, &bad_tag, b"acct1").is_err());
        assert!(aes256_gcm_decrypt_impl(&[0u8; 16], &nonce, &ct, &tag, b"").is_err());
    }

    #[test]
    fn test_pbkdf2_sha256_rfc6070() {
        let dk = pbkdf2_sha256_impl(b"password", b"salt", 1, 32).unwrap();
        let hex: String = dk.iter().map(|b| format!("{b:02x}")).collect();
        assert_eq!(
            hex,
            "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b"
        );
    }

    #[test]
    fn test_sha256_and_sha1() {
        let h256 = Sha256::digest(b"abc");
        let hex256: String = h256.iter().map(|b| format!("{b:02x}")).collect();
        assert_eq!(
            hex256,
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );

        let h1 = Sha1::digest(b"abc");
        let hex1: String = h1.iter().map(|b| format!("{b:02x}")).collect();
        assert_eq!(hex1, "a9993e364706816aba3e25717850c26c9cd0d89d");
    }
}
