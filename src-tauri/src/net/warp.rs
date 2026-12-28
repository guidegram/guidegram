use crate::models::WarpStatus;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use guidegram_core::warp_crypto::{
    blake2s_impl, chacha20_poly1305_open_impl, chacha20_poly1305_seal_impl, x25519_keypair_impl,
    x25519_shared_secret_impl,
};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream, UdpSocket};
use tokio::sync::{mpsc, watch};

const NOISE_CONSTRUCTION: &[u8] = b"Noise_IKpsk2_25519_ChaChaPoly_BLAKE2s";
const NOISE_IDENTIFIER: &[u8] = b"WireGuard v1 zx2c4 uapi local domain";
const LABEL_MAC1: &[u8] = b"mac1----";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WarpPeerEndpoint {
    pub v4: String,
    pub v6: String,
    pub host: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WarpPeerConfig {
    pub public_key: String,
    pub endpoint: WarpPeerEndpoint,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WarpInterfaceAddresses {
    pub v4: String,
    pub v6: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WarpInterfaceConfig {
    pub addresses: WarpInterfaceAddresses,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WarpConfigPayload {
    pub client_id: String,
    pub peers: Vec<WarpPeerConfig>,
    pub interface: WarpInterfaceConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WarpRegistrationResult {
    pub id: String,
    pub token: String,
    pub config: WarpConfigPayload,
}

#[derive(Debug, Clone)]
pub struct HandshakeInitiation {
    pub packet: Vec<u8>,
    pub ephemeral_priv: [u8; 32],
    pub ephemeral_pub: [u8; 32],
    pub sender_index: u32,
    pub h: [u8; 32],
    pub c: [u8; 32],
}

#[derive(Debug, Clone)]
pub struct HandshakeSessionKeys {
    pub send_key: [u8; 32],
    pub recv_key: [u8; 32],
    pub remote_index: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TcpFlags {
    pub fin: bool,
    pub syn: bool,
    pub rst: bool,
    pub psh: bool,
    pub ack: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedTcpPacket {
    pub src_ip: [u8; 4],
    pub dst_ip: [u8; 4],
    pub src_port: u16,
    pub dst_port: u16,
    pub seq: u32,
    pub ack: u32,
    pub flags: TcpFlags,
    pub payload: Vec<u8>,
}

pub struct WireGuardCrypto;

impl WireGuardCrypto {
    pub fn blake2s(input: &[u8], key: Option<&[u8]>, out_len: usize) -> Result<Vec<u8>, String> {
        blake2s_impl(input, key, out_len)
    }

    pub fn blake2s_32(input: &[u8]) -> [u8; 32] {
        let vec = blake2s_impl(input, None, 32).expect("32-byte blake2s must succeed");
        let mut arr = [0u8; 32];
        arr.copy_from_slice(&vec);
        arr
    }

    pub fn hmac_blake2s(key: &[u8], input: &[u8]) -> [u8; 32] {
        const BLOCK_SIZE: usize = 64;
        let normalized_key = if key.len() > BLOCK_SIZE {
            Self::blake2s_32(key).to_vec()
        } else {
            key.to_vec()
        };
        let mut k_pad = [0u8; BLOCK_SIZE];
        k_pad[..normalized_key.len()].copy_from_slice(&normalized_key);

        let mut ipad = Vec::with_capacity(BLOCK_SIZE + input.len());
        let mut opad = Vec::with_capacity(BLOCK_SIZE + 32);
        for &b in &k_pad {
            ipad.push(b ^ 0x36);
            opad.push(b ^ 0x5c);
        }
        ipad.extend_from_slice(input);
        let inner = Self::blake2s_32(&ipad);
        opad.extend_from_slice(&inner);
        Self::blake2s_32(&opad)
    }

    pub fn kdf1(key: &[u8], input: &[u8]) -> [u8; 32] {
        let prk = Self::hmac_blake2s(key, input);
        Self::hmac_blake2s(&prk, &[0x01])
    }

    pub fn kdf2(key: &[u8], input: &[u8]) -> ([u8; 32], [u8; 32]) {
        let prk = Self::hmac_blake2s(key, input);
        let t1 = Self::hmac_blake2s(&prk, &[0x01]);
        let mut t2_in = Vec::with_capacity(33);
        t2_in.extend_from_slice(&t1);
        t2_in.push(0x02);
        let t2 = Self::hmac_blake2s(&prk, &t2_in);
        (t1, t2)
    }

    pub fn kdf3(key: &[u8], input: &[u8]) -> ([u8; 32], [u8; 32], [u8; 32]) {
        let prk = Self::hmac_blake2s(key, input);
        let t1 = Self::hmac_blake2s(&prk, &[0x01]);
        let mut t2_in = Vec::with_capacity(33);
        t2_in.extend_from_slice(&t1);
        t2_in.push(0x02);
        let t2 = Self::hmac_blake2s(&prk, &t2_in);
        let mut t3_in = Vec::with_capacity(33);
        t3_in.extend_from_slice(&t2);
        t3_in.push(0x03);
        let t3 = Self::hmac_blake2s(&prk, &t3_in);
        (t1, t2, t3)
    }

    pub fn aead_encrypt(
        key: &[u8; 32],
        counter: u64,
        plaintext: &[u8],
        aad: &[u8],
    ) -> Result<Vec<u8>, String> {
        let mut iv = [0u8; 12];
        iv[4..12].copy_from_slice(&counter.to_le_bytes());
        chacha20_poly1305_seal_impl(key, &iv, plaintext, aad)
    }

    pub fn aead_decrypt(
        key: &[u8; 32],
        counter: u64,
        ciphertext_with_tag: &[u8],
        aad: &[u8],
    ) -> Option<Vec<u8>> {
        if ciphertext_with_tag.len() < 16 {
            return None;
        }
        let mut iv = [0u8; 12];
        iv[4..12].copy_from_slice(&counter.to_le_bytes());
        chacha20_poly1305_open_impl(key, &iv, ciphertext_with_tag, aad).ok()
    }

    pub fn create_tai64n_timestamp() -> [u8; 12] {
        let now_ms = chrono::Utc::now().timestamp_millis().max(0) as u64;
        let tai_sec = (now_ms / 1000).saturating_add(4_611_686_018_427_387_914);
        let tai_nano = ((now_ms % 1000) * 1_000_000) as u32;
        let mut tai = [0u8; 12];
        tai[0..8].copy_from_slice(&tai_sec.to_be_bytes());
        tai[8..12].copy_from_slice(&tai_nano.to_be_bytes());
        tai
    }

    pub fn create_handshake_initiation(
        client_static_priv: &[u8; 32],
        client_static_pub: &[u8; 32],
        peer_static_pub: &[u8; 32],
        client_id: [u8; 3],
        sender_index: Option<u32>,
    ) -> Result<HandshakeInitiation, String> {
        let sender_idx = sender_index.unwrap_or_else(rand::random);
        let (eph_priv, eph_pub) = x25519_keypair_impl()?;

        let h0 = Self::blake2s_32(NOISE_CONSTRUCTION);
        let c0 = h0;
        let h1 = Self::blake2s_32(&[&h0[..], NOISE_IDENTIFIER].concat());
        let h2 = Self::blake2s_32(&[&h1[..], &peer_static_pub[..]].concat());

        // Mix ephemeral
        let h3 = Self::blake2s_32(&[&h2[..], &eph_pub[..]].concat());
        let ss1 = x25519_shared_secret_impl(&eph_priv, peer_static_pub)?;
        let (c1, k1) = Self::kdf2(&c0, &ss1);

        // Encrypt static
        let enc_static = Self::aead_encrypt(&k1, 0, client_static_pub, &h3)?;
        let h4 = Self::blake2s_32(&[&h3[..], &enc_static[..]].concat());

        // Mix static
        let ss2 = x25519_shared_secret_impl(client_static_priv, peer_static_pub)?;
        let (c2, k2) = Self::kdf2(&c1, &ss2);

        // Encrypt TAI64N timestamp
        let tai = Self::create_tai64n_timestamp();
        let enc_timestamp = Self::aead_encrypt(&k2, 0, &tai, &h4)?;
        let h5 = Self::blake2s_32(&[&h4[..], &enc_timestamp[..]].concat());

        let mut packet116 = [0u8; 116];
        packet116[0] = 0x01;
        packet116[1..4].copy_from_slice(&client_id);
        packet116[4..8].copy_from_slice(&sender_idx.to_le_bytes());
        packet116[8..40].copy_from_slice(&eph_pub);
        packet116[40..88].copy_from_slice(&enc_static);
        packet116[88..116].copy_from_slice(&enc_timestamp);

        let mac1_key = Self::blake2s_32(&[LABEL_MAC1, &peer_static_pub[..]].concat());
        let mac1 = Self::blake2s(&packet116, Some(&mac1_key), 16)?;
        let mut packet = Vec::with_capacity(148);
        packet.extend_from_slice(&packet116);
        packet.extend_from_slice(&mac1);
        packet.extend_from_slice(&[0u8; 16]); // mac2

        Ok(HandshakeInitiation {
            packet,
            ephemeral_priv: eph_priv,
            ephemeral_pub: eph_pub,
            sender_index: sender_idx,
            h: h5,
            c: c2,
        })
    }

    pub fn parse_handshake_response(
        response_packet: &[u8],
        client_static_priv: &[u8; 32],
        ephemeral_priv: &[u8; 32],
        sender_index: u32,
        h: &[u8; 32],
        c: &[u8; 32],
    ) -> Option<HandshakeSessionKeys> {
        if response_packet.len() < 92 || response_packet[0] != 0x02 {
            return None;
        }
        let server_sender_index = u32::from_le_bytes(response_packet[4..8].try_into().ok()?);
        let receiver_index = u32::from_le_bytes(response_packet[8..12].try_into().ok()?);
        if receiver_index != sender_index {
            return None;
        }

        let server_eph_pub: [u8; 32] = response_packet[12..44].try_into().ok()?;
        let enc_nothing = &response_packet[44..60];

        let h6 = Self::blake2s_32(&[&h[..], &server_eph_pub[..]].concat());
        let ss3 = x25519_shared_secret_impl(ephemeral_priv, &server_eph_pub).ok()?;
        let (c3, _) = Self::kdf2(c, &ss3);

        let ss4 = x25519_shared_secret_impl(client_static_priv, &server_eph_pub).ok()?;
        let (c4, _) = Self::kdf2(&c3, &ss4);

        let psk = [0u8; 32];
        let (c5, tau, k5) = Self::kdf3(&c4, &psk);
        let h7 = Self::blake2s_32(&[&h6[..], &tau[..]].concat());

        Self::aead_decrypt(&k5, 0, enc_nothing, &h7)?;

        let (send_key, recv_key) = Self::kdf2(&c5, &[]);
        Some(HandshakeSessionKeys {
            send_key,
            recv_key,
            remote_index: server_sender_index,
        })
    }

    pub fn create_transport_data_packet(
        send_key: &[u8; 32],
        counter: u64,
        receiver_index: u32,
        payload: &[u8],
        client_id: [u8; 3],
    ) -> Result<Vec<u8>, String> {
        let mut out = Vec::with_capacity(16 + payload.len() + 16);
        out.push(0x04);
        out.extend_from_slice(&client_id);
        out.extend_from_slice(&receiver_index.to_le_bytes());
        out.extend_from_slice(&counter.to_le_bytes());
        let encrypted = Self::aead_encrypt(send_key, counter, payload, &[])?;
        out.extend_from_slice(&encrypted);
        Ok(out)
    }

    pub fn decrypt_transport_data_packet(
        recv_key: &[u8; 32],
        packet: &[u8],
    ) -> Option<(u64, Vec<u8>)> {
        if packet.len() < 32 || packet[0] != 0x04 {
            return None;
        }
        let counter = u64::from_le_bytes(packet[8..16].try_into().ok()?);
        let payload = Self::aead_decrypt(recv_key, counter, &packet[16..], &[])?;
        Some((counter, payload))
    }

    pub fn create_keepalive_packet(
        send_key: &[u8; 32],
        counter: u64,
        receiver_index: u32,
        client_id: [u8; 3],
    ) -> Result<Vec<u8>, String> {
        Self::create_transport_data_packet(send_key, counter, receiver_index, &[], client_id)
    }

    pub fn compute_checksum(buf: &[u8]) -> u16 {
        let mut sum: u32 = 0;
        let mut i = 0;
        while i + 1 < buf.len() {
            sum += u16::from_be_bytes([buf[i], buf[i + 1]]) as u32;
            i += 2;
        }
        if buf.len() % 2 == 1 {
            sum += (buf[buf.len() - 1] as u32) << 8;
        }
        while (sum >> 16) != 0 {
            sum = (sum & 0xffff) + (sum >> 16);
        }
        !(sum as u16)
    }

    pub fn compute_tcp_checksum(src_ip: [u8; 4], dst_ip: [u8; 4], tcp_buf: &[u8]) -> u16 {
        let mut sum: u32 = 0;
        sum += u16::from_be_bytes([src_ip[0], src_ip[1]]) as u32;
        sum += u16::from_be_bytes([src_ip[2], src_ip[3]]) as u32;
        sum += u16::from_be_bytes([dst_ip[0], dst_ip[1]]) as u32;
        sum += u16::from_be_bytes([dst_ip[2], dst_ip[3]]) as u32;
        sum += 6; // TCP
        sum += tcp_buf.len() as u32;

        let mut i = 0;
        while i + 1 < tcp_buf.len() {
            sum += u16::from_be_bytes([tcp_buf[i], tcp_buf[i + 1]]) as u32;
            i += 2;
        }
        if tcp_buf.len() % 2 == 1 {
            sum += (tcp_buf[tcp_buf.len() - 1] as u32) << 8;
        }
        while (sum >> 16) != 0 {
            sum = (sum & 0xffff) + (sum >> 16);
        }
        !(sum as u16)
    }

    pub fn create_ip_tcp_packet(
        src_ip: [u8; 4],
        dst_ip: [u8; 4],
        src_port: u16,
        dst_port: u16,
        seq: u32,
        ack: u32,
        flags: u8,
        payload: &[u8],
    ) -> Vec<u8> {
        Self::create_ip_tcp_packet_with_options(
            src_ip, dst_ip, src_port, dst_port, seq, ack, flags, &[], payload,
        )
    }

    #[allow(clippy::too_many_arguments)]
    pub fn create_ip_tcp_packet_with_options(
        src_ip: [u8; 4],
        dst_ip: [u8; 4],
        src_port: u16,
        dst_port: u16,
        seq: u32,
        ack: u32,
        flags: u8,
        options: &[u8],
        payload: &[u8],
    ) -> Vec<u8> {
        let padded_opts_len = (options.len() + 3) & !3;
        let tcp_header_len = 20 + padded_opts_len;
        let tcp_len = tcp_header_len + payload.len();
        let mut tcp_buf = vec![0u8; tcp_len];
        tcp_buf[0..2].copy_from_slice(&src_port.to_be_bytes());
        tcp_buf[2..4].copy_from_slice(&dst_port.to_be_bytes());
        tcp_buf[4..8].copy_from_slice(&seq.to_be_bytes());
        tcp_buf[8..12].copy_from_slice(&ack.to_be_bytes());
        tcp_buf[12] = ((tcp_header_len >> 2) as u8) << 4;
        tcp_buf[13] = flags;
        tcp_buf[14..16].copy_from_slice(&65535u16.to_be_bytes());
        if !options.is_empty() {
            tcp_buf[20..20 + options.len()].copy_from_slice(options);
        }
        if !payload.is_empty() {
            tcp_buf[tcp_header_len..].copy_from_slice(payload);
        }
        let tcp_csum = Self::compute_tcp_checksum(src_ip, dst_ip, &tcp_buf);
        tcp_buf[16..18].copy_from_slice(&tcp_csum.to_be_bytes());

        let total_ip_len = (20 + tcp_len) as u16;
        let mut ip_buf = vec![0u8; total_ip_len as usize];
        ip_buf[0] = 0x45;
        ip_buf[2..4].copy_from_slice(&total_ip_len.to_be_bytes());
        ip_buf[4..6].copy_from_slice(&rand::random::<u16>().to_be_bytes());
        ip_buf[6..8].copy_from_slice(&0x4000u16.to_be_bytes());
        ip_buf[8] = 64;
        ip_buf[9] = 6;
        ip_buf[12..16].copy_from_slice(&src_ip);
        ip_buf[16..20].copy_from_slice(&dst_ip);
        let ip_csum = Self::compute_checksum(&ip_buf[..20]);
        ip_buf[10..12].copy_from_slice(&ip_csum.to_be_bytes());
        ip_buf[20..].copy_from_slice(&tcp_buf);
        ip_buf
    }

    pub fn parse_ip_tcp_packet(buf: &[u8]) -> Option<ParsedTcpPacket> {
        if buf.len() < 40 {
            return None;
        }
        if (buf[0] >> 4) != 4 {
            return None;
        }
        let ip_header_len = ((buf[0] & 0x0f) as usize) * 4;
        if ip_header_len < 20 || ip_header_len > buf.len() {
            return None;
        }
        if buf[9] != 6 {
            return None;
        }

        let src_ip: [u8; 4] = buf[12..16].try_into().ok()?;
        let dst_ip: [u8; 4] = buf[16..20].try_into().ok()?;

        let tcp_buf = &buf[ip_header_len..];
        if tcp_buf.len() < 20 {
            return None;
        }

        let src_port = u16::from_be_bytes([tcp_buf[0], tcp_buf[1]]);
        let dst_port = u16::from_be_bytes([tcp_buf[2], tcp_buf[3]]);
        let seq = u32::from_be_bytes([tcp_buf[4], tcp_buf[5], tcp_buf[6], tcp_buf[7]]);
        let ack = u32::from_be_bytes([tcp_buf[8], tcp_buf[9], tcp_buf[10], tcp_buf[11]]);
        let tcp_header_len = ((tcp_buf[12] >> 4) as usize) * 4;
        if tcp_header_len < 20 || tcp_header_len > tcp_buf.len() {
            return None;
        }
        let flags_byte = tcp_buf[13];

        Some(ParsedTcpPacket {
            src_ip,
            dst_ip,
            src_port,
            dst_port,
            seq,
            ack,
            flags: TcpFlags {
                fin: (flags_byte & 0x01) != 0,
                syn: (flags_byte & 0x02) != 0,
                rst: (flags_byte & 0x04) != 0,
                psh: (flags_byte & 0x08) != 0,
                ack: (flags_byte & 0x10) != 0,
            },
            payload: tcp_buf[tcp_header_len..].to_vec(),
        })
    }
}

struct WarpInstance {
    status: WarpStatus,
    registration_data: Option<WarpRegistrationResult>,
    private_key_raw: Option<[u8; 32]>,
    public_key_raw: Option<[u8; 32]>,
    client_id_raw: [u8; 3],
    peer_public_key_raw: Option<[u8; 32]>,
    socks_port: u16,
    bytes_sent: Arc<AtomicU64>,
    bytes_received: Arc<AtomicU64>,
    shutdown_tx: Option<watch::Sender<bool>>,
}

impl WarpInstance {
    fn new(socks_port: u16) -> Self {
        Self {
            status: WarpStatus::default(),
            registration_data: None,
            private_key_raw: None,
            public_key_raw: None,
            client_id_raw: [0u8; 3],
            peer_public_key_raw: None,
            socks_port,
            bytes_sent: Arc::new(AtomicU64::new(0)),
            bytes_received: Arc::new(AtomicU64::new(0)),
            shutdown_tx: None,
        }
    }

    fn stop_tunnel(&mut self) {
        if let Some(tx) = self.shutdown_tx.take() {
            let _ = tx.send(true);
        }
        self.status = WarpStatus {
            enabled: false,
            connected: false,
            ..Default::default()
        };
    }
}

pub struct WarpManager {
    instances: Mutex<HashMap<String, WarpInstance>>,
}

impl Default for WarpManager {
    fn default() -> Self {
        Self::new()
    }
}

impl WarpManager {
    pub fn new() -> Self {
        Self {
            instances: Mutex::new(HashMap::new()),
        }
    }

    pub fn get_warp_status(&self, account_id: &str) -> WarpStatus {
        let key = if account_id.trim().is_empty() {
            "global"
        } else {
            account_id
        };
        let mut guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
        let next_port = 24080 + (guard.len() as u16);
        let inst = guard
            .entry(key.to_string())
            .or_insert_with(|| WarpInstance::new(next_port));
        let mut s = inst.status.clone();
        s.port = Some(inst.socks_port);
        s.bytes_sent = Some(inst.bytes_sent.load(Ordering::Relaxed));
        s.bytes_received = Some(inst.bytes_received.load(Ordering::Relaxed));
        s
    }

    pub async fn register_ephemeral_identity(
        &self,
        account_id: &str,
    ) -> Result<WarpRegistrationResult, String> {
        let (priv_key, pub_key) = x25519_keypair_impl()?;
        let pub_b64 = BASE64.encode(pub_key);

        let mut install_id = [0u8; 16];
        let mut serial = [0u8; 12];
        rand::thread_rng().fill_bytes(&mut install_id);
        rand::thread_rng().fill_bytes(&mut serial);

        let body = serde_json::json!({
            "key": pub_b64,
            "install_id": hex::encode(install_id),
            "fcm_token": "",
            "tos": chrono::Utc::now().to_rfc3339(),
            "model": "PC",
            "serial_number": hex::encode(serial),
            "locale": "en_US",
        });

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(6))
            .build()
            .map_err(|e| format!("Failed building WARP HTTP client: {e}"))?;

        let resp = client
            .post("https://api.cloudflareclient.com/v0a2158/reg")
            .header(reqwest::header::USER_AGENT, "okhttp/3.12.1")
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Cloudflare WARP registration request failed: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!(
                "Cloudflare WARP registration returned HTTP {}",
                resp.status()
            ));
        }

        let reg: WarpRegistrationResult = resp
            .json()
            .await
            .map_err(|e| format!("Failed parsing WARP registration JSON: {e}"))?;

        let client_id_bytes = BASE64
            .decode(reg.config.client_id.trim())
            .ok()
            .filter(|b| b.len() >= 3)
            .map(|b| [b[0], b[1], b[2]])
            .unwrap_or([0u8; 3]);

        let peer_pub = reg
            .config
            .peers
            .first()
            .and_then(|p| BASE64.decode(p.public_key.trim()).ok())
            .and_then(|b| <[u8; 32]>::try_from(b).ok());

        let key = if account_id.trim().is_empty() {
            "global"
        } else {
            account_id
        };
        let mut guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
        let next_port = 24080 + (guard.len() as u16);
        let inst = guard
            .entry(key.to_string())
            .or_insert_with(|| WarpInstance::new(next_port));
        inst.private_key_raw = Some(priv_key);
        inst.public_key_raw = Some(pub_key);
        inst.client_id_raw = client_id_bytes;
        inst.peer_public_key_raw = peer_pub;
        inst.registration_data = Some(reg.clone());

        Ok(reg)
    }

    pub async fn toggle_warp(&self, enable: Option<bool>, account_id: &str) -> WarpStatus {
        let key = if account_id.trim().is_empty() {
            "global".to_string()
        } else {
            account_id.to_string()
        };

        let (currently_enabled, has_reg) = {
            let mut guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
            let next_port = 24080 + (guard.len() as u16);
            let inst = guard
                .entry(key.clone())
                .or_insert_with(|| WarpInstance::new(next_port));
            (
                inst.status.enabled,
                inst.registration_data.is_some() && inst.private_key_raw.is_some(),
            )
        };

        let target = enable.unwrap_or(!currently_enabled);
        if !target {
            let mut guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(inst) = guard.get_mut(&key) {
                inst.stop_tunnel();
            }
            return self.get_warp_status(&key);
        }

        if !has_reg {
            if let Err(err) = self.register_ephemeral_identity(&key).await {
                let mut guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
                if let Some(inst) = guard.get_mut(&key) {
                    inst.status = WarpStatus {
                        enabled: false,
                        connected: false,
                        error: Some(err),
                        ..Default::default()
                    };
                }
                return self.get_warp_status(&key);
            }
        }

        let (priv_key, pub_key, peer_pub, client_id, endpoint, client_v4, preferred_port, bs, br) = {
            let guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
            let Some(inst) = guard.get(&key) else {
                return WarpStatus::default();
            };
            let peer = inst.registration_data.as_ref().and_then(|r| r.config.peers.first());
            let ep = peer
                .map(|p| p.endpoint.v4.clone())
                .unwrap_or_else(|| "162.159.192.1:2408".to_string());
            let v4 = inst
                .registration_data
                .as_ref()
                .map(|r| r.config.interface.addresses.v4.clone())
                .unwrap_or_else(|| "172.16.0.2".to_string());
            (
                inst.private_key_raw,
                inst.public_key_raw,
                inst.peer_public_key_raw,
                inst.client_id_raw,
                ep,
                v4,
                inst.socks_port,
                Arc::clone(&inst.bytes_sent),
                Arc::clone(&inst.bytes_received),
            )
        };

        let (Some(priv_k), Some(pub_k), Some(peer_k)) = (priv_key, pub_key, peer_pub) else {
            let mut guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(inst) = guard.get_mut(&key) {
                inst.status = WarpStatus {
                    enabled: false,
                    connected: false,
                    error: Some("Missing WireGuard peer/client cryptographic keys".to_string()),
                    ..Default::default()
                };
            }
            return self.get_warp_status(&key);
        };

        let start = Instant::now();
        match start_warp_tunnel_and_socks(
            priv_k,
            pub_k,
            peer_k,
            client_id,
            &endpoint,
            &client_v4,
            preferred_port,
            bs,
            br,
        )
        .await
        {
            Ok((bound_port, tx)) => {
                let ping = start.elapsed().as_millis().max(1) as u64;
                let mut guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
                if let Some(inst) = guard.get_mut(&key) {
                    inst.socks_port = bound_port;
                    inst.shutdown_tx = Some(tx);
                    inst.status = WarpStatus {
                        enabled: true,
                        connected: true,
                        client_ip: Some(client_v4),
                        endpoint: Some(endpoint),
                        ping_ms: Some(ping),
                        port: Some(bound_port),
                        bytes_sent: Some(0),
                        bytes_received: Some(0),
                        error: None,
                    };
                }
            }
            Err(err) => {
                let mut guard = self.instances.lock().unwrap_or_else(|e| e.into_inner());
                if let Some(inst) = guard.get_mut(&key) {
                    inst.status = WarpStatus {
                        enabled: false,
                        connected: false,
                        endpoint: Some(endpoint),
                        error: Some(err),
                        ..Default::default()
                    };
                }
            }
        }

        self.get_warp_status(&key)
    }
}

fn parse_ipv4_cidr(addr: &str) -> [u8; 4] {
    let bare = addr.split('/').next().unwrap_or("").trim();
    bare.parse::<std::net::Ipv4Addr>()
        .map(|ip| ip.octets())
        .unwrap_or([172, 16, 0, 2])
}

struct WireGuardTunnel {
    udp: Arc<UdpSocket>,
    client_v4: [u8; 4],
    client_id: [u8; 3],
    session_keys: Arc<Mutex<Option<HandshakeSessionKeys>>>,
    handshake_rx: watch::Receiver<bool>,
    send_counter: Arc<AtomicU64>,
    streams: Arc<Mutex<HashMap<u16, mpsc::UnboundedSender<ParsedTcpPacket>>>>,
    bytes_sent: Arc<AtomicU64>,
}

impl WireGuardTunnel {
    async fn wait_for_session_keys(&self, timeout: Duration) -> Result<HandshakeSessionKeys, String> {
        if let Some(keys) = self.session_keys.lock().ok().and_then(|g| g.clone()) {
            return Ok(keys);
        }
        let mut rx = self.handshake_rx.clone();
        tokio::time::timeout(timeout, async {
            loop {
                if *rx.borrow_and_update() {
                    break;
                }
                if rx.changed().await.is_err() {
                    return Err("WireGuard tunnel closed before handshake completed".to_string());
                }
            }
            Ok::<(), String>(())
        })
        .await
        .map_err(|_| "WireGuard handshake timed out".to_string())??;

        self.session_keys
            .lock()
            .ok()
            .and_then(|g| g.clone())
            .ok_or_else(|| "WireGuard session keys unavailable".to_string())
    }

    async fn send_ip_packet(&self, ip_packet: &[u8]) -> Result<(), String> {
        let keys = self
            .session_keys
            .lock()
            .ok()
            .and_then(|g| g.clone())
            .ok_or_else(|| "WireGuard session keys not established".to_string())?;
        let counter = self.send_counter.fetch_add(1, Ordering::Relaxed);
        let pkt = WireGuardCrypto::create_transport_data_packet(
            &keys.send_key,
            counter,
            keys.remote_index,
            ip_packet,
            self.client_id,
        )?;
        let sent = self
            .udp
            .send(&pkt)
            .await
            .map_err(|e| format!("Failed sending WireGuard Type 4 packet: {e}"))?;
        self.bytes_sent.fetch_add(sent as u64, Ordering::Relaxed);
        Ok(())
    }

    fn allocate_stream(&self) -> (u16, mpsc::UnboundedReceiver<ParsedTcpPacket>) {
        let (tx, rx) = mpsc::unbounded_channel();
        let mut guard = self.streams.lock().unwrap_or_else(|e| e.into_inner());
        let mut port = 30_000 + (rand::random::<u16>() % 30_000);
        while guard.contains_key(&port) {
            port = 30_000 + ((port.wrapping_sub(30_000).wrapping_add(1)) % 30_000);
        }
        guard.insert(port, tx);
        (port, rx)
    }

    fn remove_stream(&self, src_port: u16) {
        if let Ok(mut guard) = self.streams.lock() {
            guard.remove(&src_port);
        }
    }
}

struct UserspaceTcpStack {
    tunnel: Arc<WireGuardTunnel>,
}

impl UserspaceTcpStack {
    fn new(tunnel: Arc<WireGuardTunnel>) -> Self {
        Self { tunnel }
    }

    fn create_stream(&self, dst_ip: [u8; 4], dst_port: u16) -> UserspaceTcpStream {
        let (src_port, rx) = self.tunnel.allocate_stream();
        UserspaceTcpStream {
            tunnel: Arc::clone(&self.tunnel),
            src_port,
            dst_ip,
            dst_port,
            client_seq: rand::random::<u32>(),
            server_seq: 0,
            rx,
            closed: false,
        }
    }
}

struct UserspaceTcpStream {
    tunnel: Arc<WireGuardTunnel>,
    src_port: u16,
    dst_ip: [u8; 4],
    dst_port: u16,
    client_seq: u32,
    server_seq: u32,
    rx: mpsc::UnboundedReceiver<ParsedTcpPacket>,
    closed: bool,
}

impl Drop for UserspaceTcpStream {
    fn drop(&mut self) {
        self.tunnel.remove_stream(self.src_port);
    }
}

impl UserspaceTcpStream {
    async fn connect(&mut self) -> Result<(), String> {
        // SYN with MSS = 1360 bytes option
        const SYN_MSS_OPTS: [u8; 4] = [0x02, 0x04, 0x05, 0x50];
        let syn_pkt = WireGuardCrypto::create_ip_tcp_packet_with_options(
            self.tunnel.client_v4,
            self.dst_ip,
            self.src_port,
            self.dst_port,
            self.client_seq,
            0,
            0x02, // SYN
            &SYN_MSS_OPTS,
            &[],
        );
        self.tunnel.send_ip_packet(&syn_pkt).await?;

        let syn_ack = tokio::time::timeout(Duration::from_secs(4), async {
            while let Some(pkt) = self.rx.recv().await {
                if pkt.flags.rst {
                    return Err("WARP TCP connection reset by remote peer".to_string());
                }
                if pkt.flags.syn && pkt.flags.ack {
                    return Ok(pkt);
                }
            }
            Err("WARP TCP stream channel closed during handshake".to_string())
        })
        .await
        .map_err(|_| "WARP TCP SYN-ACK timed out".to_string())??;

        self.server_seq = syn_ack.seq.wrapping_add(1);
        self.client_seq = self.client_seq.wrapping_add(1);

        let ack_pkt = WireGuardCrypto::create_ip_tcp_packet(
            self.tunnel.client_v4,
            self.dst_ip,
            self.src_port,
            self.dst_port,
            self.client_seq,
            self.server_seq,
            0x10, // ACK
            &[],
        );
        self.tunnel.send_ip_packet(&ack_pkt).await?;
        Ok(())
    }

    async fn write_payload(&mut self, data: &[u8]) -> Result<(), String> {
        const MSS: usize = 1360;
        for chunk in data.chunks(MSS) {
            let pkt = WireGuardCrypto::create_ip_tcp_packet(
                self.tunnel.client_v4,
                self.dst_ip,
                self.src_port,
                self.dst_port,
                self.client_seq,
                self.server_seq,
                0x18, // PSH | ACK
                chunk,
            );
            self.client_seq = self.client_seq.wrapping_add(chunk.len() as u32);
            self.tunnel.send_ip_packet(&pkt).await?;
        }
        Ok(())
    }

    async fn recv_packet(&mut self) -> Option<ParsedTcpPacket> {
        self.rx.recv().await
    }

    async fn handle_incoming_packet(&mut self, pkt: ParsedTcpPacket) -> Result<(Vec<u8>, bool), String> {
        if pkt.flags.rst {
            self.closed = true;
            return Ok((Vec::new(), true));
        }

        let mut payload = Vec::new();
        if !pkt.payload.is_empty() {
            self.server_seq = self.server_seq.wrapping_add(pkt.payload.len() as u32);
            payload = pkt.payload;
            let ack_pkt = WireGuardCrypto::create_ip_tcp_packet(
                self.tunnel.client_v4,
                self.dst_ip,
                self.src_port,
                self.dst_port,
                self.client_seq,
                self.server_seq,
                0x10, // ACK
                &[],
            );
            self.tunnel.send_ip_packet(&ack_pkt).await?;
        }

        if pkt.flags.fin {
            self.server_seq = self.server_seq.wrapping_add(1);
            let ack_pkt = WireGuardCrypto::create_ip_tcp_packet(
                self.tunnel.client_v4,
                self.dst_ip,
                self.src_port,
                self.dst_port,
                self.client_seq,
                self.server_seq,
                0x10, // ACK
                &[],
            );
            self.tunnel.send_ip_packet(&ack_pkt).await?;
            self.closed = true;
            return Ok((payload, true));
        }

        Ok((payload, false))
    }

    async fn close(&mut self) -> Result<(), String> {
        if !self.closed {
            self.closed = true;
            let fin_pkt = WireGuardCrypto::create_ip_tcp_packet(
                self.tunnel.client_v4,
                self.dst_ip,
                self.src_port,
                self.dst_port,
                self.client_seq,
                self.server_seq,
                0x11, // FIN | ACK
                &[],
            );
            self.client_seq = self.client_seq.wrapping_add(1);
            self.tunnel.send_ip_packet(&fin_pkt).await?;
        }
        Ok(())
    }
}

#[allow(clippy::too_many_arguments)]
async fn start_warp_tunnel_and_socks(
    client_priv: [u8; 32],
    client_pub: [u8; 32],
    peer_pub: [u8; 32],
    client_id: [u8; 3],
    endpoint: &str,
    client_v4_str: &str,
    preferred_port: u16,
    bytes_sent: Arc<AtomicU64>,
    bytes_received: Arc<AtomicU64>,
) -> Result<(u16, watch::Sender<bool>), String> {
    let udp = Arc::new(
        UdpSocket::bind("0.0.0.0:0")
            .await
            .map_err(|e| format!("Failed binding WARP UDP socket: {e}"))?,
    );
    let ep_addr = if endpoint.contains(':') {
        endpoint.to_string()
    } else {
        format!("{endpoint}:2408")
    };
    udp.connect(&ep_addr)
        .await
        .map_err(|e| format!("Failed connecting WARP UDP endpoint {ep_addr}: {e}"))?;

    let init = WireGuardCrypto::create_handshake_initiation(
        &client_priv,
        &client_pub,
        &peer_pub,
        client_id,
        None,
    )?;

    let sent = udp
        .send(&init.packet)
        .await
        .map_err(|e| format!("Failed sending WireGuard initiation: {e}"))?;
    bytes_sent.fetch_add(sent as u64, Ordering::Relaxed);

    let listener = match TcpListener::bind(("127.0.0.1", preferred_port)).await {
        Ok(l) => l,
        Err(_) => TcpListener::bind("127.0.0.1:0")
            .await
            .map_err(|e| format!("Failed binding WARP SOCKS5 bridge: {e}"))?,
    };
    let bound_port = listener
        .local_addr()
        .map_err(|e| format!("Failed querying WARP SOCKS5 port: {e}"))?
        .port();

    let (shutdown_tx, mut shutdown_rx) = watch::channel(false);
    let (handshake_tx, handshake_rx) = watch::channel(false);
    let handshake_done = Arc::new(AtomicBool::new(false));
    let session_keys: Arc<Mutex<Option<HandshakeSessionKeys>>> = Arc::new(Mutex::new(None));
    let send_counter = Arc::new(AtomicU64::new(0));
    let streams: Arc<Mutex<HashMap<u16, mpsc::UnboundedSender<ParsedTcpPacket>>>> =
        Arc::new(Mutex::new(HashMap::new()));

    let tunnel = Arc::new(WireGuardTunnel {
        udp: Arc::clone(&udp),
        client_v4: parse_ipv4_cidr(client_v4_str),
        client_id,
        session_keys: Arc::clone(&session_keys),
        handshake_rx,
        send_counter: Arc::clone(&send_counter),
        streams: Arc::clone(&streams),
        bytes_sent: Arc::clone(&bytes_sent),
    });
    let tcp_stack = Arc::new(UserspaceTcpStack::new(Arc::clone(&tunnel)));

    // Spawn UDP receiver (Type 2 Handshake + Type 4 Data routing) + 25s Keepalive task
    let udp_rx = Arc::clone(&udp);
    let br_rx = Arc::clone(&bytes_received);
    let bs_ka = Arc::clone(&bytes_sent);
    let sk_rx = Arc::clone(&session_keys);
    let hd_rx = Arc::clone(&handshake_done);
    let sc_rx = Arc::clone(&send_counter);
    let streams_rx = Arc::clone(&streams);
    let mut shutdown_udp = shutdown_tx.subscribe();
    let eph_priv = init.ephemeral_priv;
    let sender_idx = init.sender_index;
    let h_state = init.h;
    let c_state = init.c;

    tokio::spawn(async move {
        let mut buf = [0u8; 4096];
        let mut keepalive_interval = tokio::time::interval(Duration::from_secs(25));
        keepalive_interval.tick().await;

        loop {
            tokio::select! {
                _ = shutdown_udp.changed() => {
                    if *shutdown_udp.borrow() {
                        break;
                    }
                }
                _ = keepalive_interval.tick() => {
                    let keys_opt = sk_rx.lock().ok().and_then(|g| g.clone());
                    if let Some(keys) = keys_opt {
                        let ctr = sc_rx.fetch_add(1, Ordering::Relaxed);
                        if let Ok(ka) = WireGuardCrypto::create_keepalive_packet(
                            &keys.send_key,
                            ctr,
                            keys.remote_index,
                            client_id,
                        ) {
                            if let Ok(sent_ka) = udp_rx.send(&ka).await {
                                bs_ka.fetch_add(sent_ka as u64, Ordering::Relaxed);
                            }
                        }
                    }
                }
                res = udp_rx.recv(&mut buf) => {
                    let Ok(n) = res else { break; };
                    br_rx.fetch_add(n as u64, Ordering::Relaxed);
                    if n >= 92 && buf[0] == 0x02 && !hd_rx.load(Ordering::Relaxed) {
                        if let Some(keys) = WireGuardCrypto::parse_handshake_response(
                            &buf[..n],
                            &client_priv,
                            &eph_priv,
                            sender_idx,
                            &h_state,
                            &c_state,
                        ) {
                            if let Ok(mut guard) = sk_rx.lock() {
                                *guard = Some(keys);
                            }
                            sc_rx.store(0, Ordering::Relaxed);
                            hd_rx.store(true, Ordering::Relaxed);
                            let _ = handshake_tx.send(true);
                        }
                    } else if n >= 32 && buf[0] == 0x04 {
                        let recv_key_opt = sk_rx.lock().ok().and_then(|g| g.as_ref().map(|k| k.recv_key));
                        if let Some(recv_key) = recv_key_opt {
                            if let Some((_, payload)) = WireGuardCrypto::decrypt_transport_data_packet(&recv_key, &buf[..n]) {
                                if !payload.is_empty() {
                                    if let Some(parsed) = WireGuardCrypto::parse_ip_tcp_packet(&payload) {
                                        let target_port = parsed.dst_port;
                                        let mut guard = streams_rx.lock().unwrap_or_else(|e| e.into_inner());
                                        if let Some(tx) = guard.get(&target_port) {
                                            if tx.send(parsed).is_err() {
                                                guard.remove(&target_port);
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    });

    // Spawn SOCKS5 accept loop
    tokio::spawn(async move {
        loop {
            tokio::select! {
                _ = shutdown_rx.changed() => {
                    if *shutdown_rx.borrow() {
                        break;
                    }
                }
                accepted = listener.accept() => {
                    let Ok((mut sock, _)) = accepted else { break; };
                    let stack_clone = Arc::clone(&tcp_stack);
                    tokio::spawn(async move {
                        let _ = handle_warp_socks_client(&mut sock, bound_port, stack_clone).await;
                    });
                }
            }
        }
    });

    Ok((bound_port, shutdown_tx))
}

async fn resolve_target_ipv4(host: &str, dst_port: u16) -> Result<[u8; 4], String> {
    if let Ok(v4) = host.parse::<std::net::Ipv4Addr>() {
        return Ok(v4.octets());
    }
    if host.parse::<std::net::Ipv6Addr>().is_ok() {
        return Err("IPv6 targets are not supported over WARP IPv4 tunnel".to_string());
    }
    let addrs = tokio::net::lookup_host((host, dst_port))
        .await
        .map_err(|e| format!("Failed resolving host '{host}' for WARP tunnel: {e}"))?;
    for addr in addrs {
        if let std::net::SocketAddr::V4(v4) = addr {
            return Ok(v4.ip().octets());
        }
    }
    Err(format!("No IPv4 address found for '{host}'"))
}

async fn handle_warp_socks_client(
    sock: &mut TcpStream,
    bound_port: u16,
    stack: Arc<UserspaceTcpStack>,
) -> Result<(), String> {
    let mut greet = [0u8; 2];
    sock.read_exact(&mut greet).await.map_err(|e| e.to_string())?;
    if greet[0] != 0x05 {
        return Err("Unsupported SOCKS version".to_string());
    }
    let mut methods = vec![0u8; greet[1] as usize];
    sock.read_exact(&mut methods)
        .await
        .map_err(|e| e.to_string())?;
    sock.write_all(&[0x05, 0x00])
        .await
        .map_err(|e| e.to_string())?;

    let mut req = [0u8; 4];
    sock.read_exact(&mut req).await.map_err(|e| e.to_string())?;
    if req[0] != 0x05 || req[1] != 0x01 {
        let _ = sock
            .write_all(&[0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
            .await;
        return Err("Only SOCKS5 CONNECT is supported".to_string());
    }

    let host = match req[3] {
        0x01 => {
            let mut ip = [0u8; 4];
            sock.read_exact(&mut ip).await.map_err(|e| e.to_string())?;
            format!("{}.{}.{}.{}", ip[0], ip[1], ip[2], ip[3])
        }
        0x03 => {
            let mut len = [0u8; 1];
            sock.read_exact(&mut len).await.map_err(|e| e.to_string())?;
            let mut dom = vec![0u8; len[0] as usize];
            sock.read_exact(&mut dom).await.map_err(|e| e.to_string())?;
            String::from_utf8_lossy(&dom).to_string()
        }
        0x04 => {
            let mut ip6 = [0u8; 16];
            sock.read_exact(&mut ip6).await.map_err(|e| e.to_string())?;
            let _ = sock
                .write_all(&[0x05, 0x08, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await;
            return Err("IPv6 ATYP not supported over WARP IPv4 tunnel".to_string());
        }
        _ => {
            let _ = sock
                .write_all(&[0x05, 0x08, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await;
            return Err("Unsupported ATYP".to_string());
        }
    };
    let mut port_buf = [0u8; 2];
    sock.read_exact(&mut port_buf)
        .await
        .map_err(|e| e.to_string())?;
    let dst_port = u16::from_be_bytes(port_buf);

    let dst_ip = match resolve_target_ipv4(&host, dst_port).await {
        Ok(ip) => ip,
        Err(err) => {
            let _ = sock
                .write_all(&[0x05, 0x04, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await;
            return Err(err);
        }
    };

    // Wait briefly (up to 4s) for WireGuard Noise handshake keys; NEVER fall back to unencrypted TcpStream::connect
    if let Err(err) = stack
        .tunnel
        .wait_for_session_keys(Duration::from_secs(4))
        .await
    {
        let _ = sock
            .write_all(&[0x05, 0x01, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
            .await;
        return Err(err);
    }

    let mut tcp_stream = stack.create_stream(dst_ip, dst_port);
    if let Err(err) = tcp_stream.connect().await {
        let _ = sock
            .write_all(&[0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
            .await;
        return Err(err);
    }

    let p_hi = ((bound_port >> 8) & 0xff) as u8;
    let p_lo = (bound_port & 0xff) as u8;
    sock.write_all(&[0x05, 0x00, 0x00, 0x01, 127, 0, 0, 1, p_hi, p_lo])
        .await
        .map_err(|e| e.to_string())?;

    let mut read_buf = [0u8; 8192];
    loop {
        tokio::select! {
            res = sock.read(&mut read_buf) => {
                match res {
                    Ok(0) | Err(_) => {
                        let _ = tcp_stream.close().await;
                        break;
                    }
                    Ok(n) => {
                        if let Err(err) = tcp_stream.write_payload(&read_buf[..n]).await {
                            let _ = tcp_stream.close().await;
                            return Err(err);
                        }
                    }
                }
            }
            pkt_opt = tcp_stream.recv_packet() => {
                let Some(pkt) = pkt_opt else {
                    break;
                };
                let (data, eof) = tcp_stream.handle_incoming_packet(pkt).await?;
                if !data.is_empty() {
                    sock.write_all(&data).await.map_err(|e| e.to_string())?;
                }
                if eof {
                    let _ = sock.shutdown().await;
                    break;
                }
            }
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_warp_crypto_handshake_and_transport_roundtrip() {
        let (client_priv, client_pub) = x25519_keypair_impl().unwrap();
        let (server_priv, server_pub) = x25519_keypair_impl().unwrap();
        let client_id = [0xaa, 0xbb, 0xcc];

        let init = WireGuardCrypto::create_handshake_initiation(
            &client_priv,
            &client_pub,
            &server_pub,
            client_id,
            Some(123456),
        )
        .unwrap();

        assert_eq!(init.packet.len(), 148);
        assert_eq!(init.packet[0], 0x01);
        assert_eq!(&init.packet[1..4], &client_id);
        assert_eq!(
            u32::from_le_bytes(init.packet[4..8].try_into().unwrap()),
            123456
        );

        // Server side simulates Noise_IKpsk2 responder creating Type 2 response (92 bytes)
        let (srv_eph_priv, srv_eph_pub) = x25519_keypair_impl().unwrap();
        let h0 = WireGuardCrypto::blake2s_32(NOISE_CONSTRUCTION);
        let h1 = WireGuardCrypto::blake2s_32(&[&h0[..], NOISE_IDENTIFIER].concat());
        let h2 = WireGuardCrypto::blake2s_32(&[&h1[..], &server_pub[..]].concat());
        let h3 = WireGuardCrypto::blake2s_32(&[&h2[..], &init.ephemeral_pub[..]].concat());
        let ss1 = x25519_shared_secret_impl(&server_priv, &init.ephemeral_pub).unwrap();
        let (c1, k1) = WireGuardCrypto::kdf2(&h0, &ss1);
        let dec_static = WireGuardCrypto::aead_decrypt(&k1, 0, &init.packet[40..88], &h3).unwrap();
        assert_eq!(dec_static.as_slice(), &client_pub);
        let h4 = WireGuardCrypto::blake2s_32(&[&h3[..], &init.packet[40..88]].concat());
        let ss2 = x25519_shared_secret_impl(&server_priv, &client_pub).unwrap();
        let (c2, k2) = WireGuardCrypto::kdf2(&c1, &ss2);
        let _tai = WireGuardCrypto::aead_decrypt(&k2, 0, &init.packet[88..116], &h4).unwrap();
        let h5 = WireGuardCrypto::blake2s_32(&[&h4[..], &init.packet[88..116]].concat());

        // Type 2 response construction
        let h6 = WireGuardCrypto::blake2s_32(&[&h5[..], &srv_eph_pub[..]].concat());
        let ss3 = x25519_shared_secret_impl(&srv_eph_priv, &init.ephemeral_pub).unwrap();
        let (c3, _) = WireGuardCrypto::kdf2(&c2, &ss3);
        let ss4 = x25519_shared_secret_impl(&srv_eph_priv, &client_pub).unwrap();
        let (c4, _) = WireGuardCrypto::kdf2(&c3, &ss4);
        let (c5, tau, k5) = WireGuardCrypto::kdf3(&c4, &[0u8; 32]);
        let h7 = WireGuardCrypto::blake2s_32(&[&h6[..], &tau[..]].concat());
        let enc_nothing = WireGuardCrypto::aead_encrypt(&k5, 0, &[], &h7).unwrap();
        let (srv_recv_key, srv_send_key) = WireGuardCrypto::kdf2(&c5, &[]);

        let mut resp_packet = vec![0u8; 92];
        resp_packet[0] = 0x02;
        resp_packet[4..8].copy_from_slice(&9999u32.to_le_bytes());
        resp_packet[8..12].copy_from_slice(&init.sender_index.to_le_bytes());
        resp_packet[12..44].copy_from_slice(&srv_eph_pub);
        resp_packet[44..60].copy_from_slice(&enc_nothing);

        let cli_keys = WireGuardCrypto::parse_handshake_response(
            &resp_packet,
            &client_priv,
            &init.ephemeral_priv,
            init.sender_index,
            &init.h,
            &init.c,
        )
        .expect("handshake response must validate");

        assert_eq!(cli_keys.remote_index, 9999);
        assert_eq!(cli_keys.send_key, srv_recv_key);
        assert_eq!(cli_keys.recv_key, srv_send_key);

        // Transport Data Packet roundtrip
        let msg = b"Telegram MTProto frame via WARP";
        let t4 = WireGuardCrypto::create_transport_data_packet(
            &cli_keys.send_key,
            1,
            cli_keys.remote_index,
            msg,
            client_id,
        )
        .unwrap();
        let (ctr, pt) = WireGuardCrypto::decrypt_transport_data_packet(&srv_recv_key, &t4).unwrap();
        assert_eq!(ctr, 1);
        assert_eq!(pt.as_slice(), msg);

        // Keepalive is exactly 32 bytes
        let ka = WireGuardCrypto::create_keepalive_packet(
            &cli_keys.send_key,
            2,
            cli_keys.remote_index,
            client_id,
        )
        .unwrap();
        assert_eq!(ka.len(), 32);

        // IPv4 + TCP checksum & parse_ip_tcp_packet roundtrip sanity
        let ip_pkt = WireGuardCrypto::create_ip_tcp_packet(
            [172, 16, 0, 2],
            [149, 154, 167, 50],
            35000,
            443,
            1000,
            2000,
            0x18,
            b"ping",
        );
        assert_eq!(ip_pkt.len(), 44);
        assert_eq!(ip_pkt[9], 6);

        let parsed = WireGuardCrypto::parse_ip_tcp_packet(&ip_pkt).expect("parse_ip_tcp_packet");
        assert_eq!(parsed.src_ip, [172, 16, 0, 2]);
        assert_eq!(parsed.dst_ip, [149, 154, 167, 50]);
        assert_eq!(parsed.src_port, 35000);
        assert_eq!(parsed.dst_port, 443);
        assert_eq!(parsed.seq, 1000);
        assert_eq!(parsed.ack, 2000);
        assert!(parsed.flags.psh && parsed.flags.ack);
        assert!(!parsed.flags.syn && !parsed.flags.fin && !parsed.flags.rst);
        assert_eq!(parsed.payload, b"ping");

        // SYN with MSS=1360 option roundtrip
        let syn_pkt = WireGuardCrypto::create_ip_tcp_packet_with_options(
            [172, 16, 0, 2],
            [149, 154, 167, 50],
            41000,
            443,
            42,
            0,
            0x02,
            &[0x02, 0x04, 0x05, 0x50],
            &[],
        );
        assert_eq!(syn_pkt.len(), 44);
        let parsed_syn = WireGuardCrypto::parse_ip_tcp_packet(&syn_pkt).unwrap();
        assert!(parsed_syn.flags.syn && !parsed_syn.flags.ack);
        assert!(parsed_syn.payload.is_empty());
    }

    #[tokio::test]
    async fn test_warp_socks5_userspace_tcp_over_mock_wireguard_udp() {
        let (client_priv, client_pub) = x25519_keypair_impl().unwrap();
        let (server_priv, server_pub) = x25519_keypair_impl().unwrap();
        let client_id = [0x11, 0x22, 0x33];

        let mock_udp = UdpSocket::bind("127.0.0.1:0").await.unwrap();
        let mock_ep = mock_udp.local_addr().unwrap().to_string();

        let bs = Arc::new(AtomicU64::new(0));
        let br = Arc::new(AtomicU64::new(0));

        // Spawn mock WireGuard UDP responder
        let responder_task = tokio::spawn(async move {
            let mut buf = [0u8; 4096];
            // 1. Receive Type 1 Handshake Initiation
            let (n, peer_addr) = mock_udp.recv_from(&mut buf).await.unwrap();
            assert_eq!(n, 148);
            assert_eq!(buf[0], 0x01);

            let sender_index = u32::from_le_bytes(buf[4..8].try_into().unwrap());
            let cli_eph_pub: [u8; 32] = buf[8..40].try_into().unwrap();
            let (srv_eph_priv, srv_eph_pub) = x25519_keypair_impl().unwrap();

            let h0 = WireGuardCrypto::blake2s_32(NOISE_CONSTRUCTION);
            let h1 = WireGuardCrypto::blake2s_32(&[&h0[..], NOISE_IDENTIFIER].concat());
            let h2 = WireGuardCrypto::blake2s_32(&[&h1[..], &server_pub[..]].concat());
            let h3 = WireGuardCrypto::blake2s_32(&[&h2[..], &cli_eph_pub[..]].concat());
            let ss1 = x25519_shared_secret_impl(&server_priv, &cli_eph_pub).unwrap();
            let (c1, k1) = WireGuardCrypto::kdf2(&h0, &ss1);
            let _ = WireGuardCrypto::aead_decrypt(&k1, 0, &buf[40..88], &h3).unwrap();
            let h4 = WireGuardCrypto::blake2s_32(&[&h3[..], &buf[40..88]].concat());
            let ss2 = x25519_shared_secret_impl(&server_priv, &client_pub).unwrap();
            let (c2, k2) = WireGuardCrypto::kdf2(&c1, &ss2);
            let _ = WireGuardCrypto::aead_decrypt(&k2, 0, &buf[88..116], &h4).unwrap();
            let h5 = WireGuardCrypto::blake2s_32(&[&h4[..], &buf[88..116]].concat());

            let h6 = WireGuardCrypto::blake2s_32(&[&h5[..], &srv_eph_pub[..]].concat());
            let ss3 = x25519_shared_secret_impl(&srv_eph_priv, &cli_eph_pub).unwrap();
            let (c3, _) = WireGuardCrypto::kdf2(&c2, &ss3);
            let ss4 = x25519_shared_secret_impl(&srv_eph_priv, &client_pub).unwrap();
            let (c4, _) = WireGuardCrypto::kdf2(&c3, &ss4);
            let (c5, tau, k5) = WireGuardCrypto::kdf3(&c4, &[0u8; 32]);
            let h7 = WireGuardCrypto::blake2s_32(&[&h6[..], &tau[..]].concat());
            let enc_nothing = WireGuardCrypto::aead_encrypt(&k5, 0, &[], &h7).unwrap();
            let (srv_recv_key, srv_send_key) = WireGuardCrypto::kdf2(&c5, &[]);

            let mut resp_packet = vec![0u8; 92];
            resp_packet[0] = 0x02;
            resp_packet[4..8].copy_from_slice(&7777u32.to_le_bytes());
            resp_packet[8..12].copy_from_slice(&sender_index.to_le_bytes());
            resp_packet[12..44].copy_from_slice(&srv_eph_pub);
            resp_packet[44..60].copy_from_slice(&enc_nothing);
            mock_udp.send_to(&resp_packet, peer_addr).await.unwrap();

            // 2. Receive Type 4 SYN
            let (n, _) = mock_udp.recv_from(&mut buf).await.unwrap();
            let (_, syn_ip) =
                WireGuardCrypto::decrypt_transport_data_packet(&srv_recv_key, &buf[..n]).unwrap();
            let syn = WireGuardCrypto::parse_ip_tcp_packet(&syn_ip).unwrap();
            assert!(syn.flags.syn && !syn.flags.ack);
            assert_eq!(syn.src_ip, [172, 16, 0, 2]);
            assert_eq!(syn.dst_ip, [149, 154, 167, 50]);
            assert_eq!(syn.dst_port, 443);

            // 3. Send Type 4 SYN | ACK
            let mut srv_ctr = 0u64;
            let mut srv_seq = 9000u32;
            let cli_ack = syn.seq.wrapping_add(1);
            let syn_ack_ip = WireGuardCrypto::create_ip_tcp_packet(
                syn.dst_ip,
                syn.src_ip,
                syn.dst_port,
                syn.src_port,
                srv_seq,
                cli_ack,
                0x12, // SYN | ACK
                &[],
            );
            srv_seq = srv_seq.wrapping_add(1);
            let t4_syn_ack = WireGuardCrypto::create_transport_data_packet(
                &srv_send_key,
                srv_ctr,
                sender_index,
                &syn_ack_ip,
                client_id,
            )
            .unwrap();
            srv_ctr += 1;
            mock_udp.send_to(&t4_syn_ack, peer_addr).await.unwrap();

            // 4. Receive Type 4 ACK
            let (n, _) = mock_udp.recv_from(&mut buf).await.unwrap();
            let (_, ack_ip) =
                WireGuardCrypto::decrypt_transport_data_packet(&srv_recv_key, &buf[..n]).unwrap();
            let ack = WireGuardCrypto::parse_ip_tcp_packet(&ack_ip).unwrap();
            assert!(ack.flags.ack && !ack.flags.syn);
            assert_eq!(ack.ack, srv_seq);

            // 5. Receive Type 4 PSH | ACK payload
            let (n, _) = mock_udp.recv_from(&mut buf).await.unwrap();
            let (_, data_ip) =
                WireGuardCrypto::decrypt_transport_data_packet(&srv_recv_key, &buf[..n]).unwrap();
            let data_pkt = WireGuardCrypto::parse_ip_tcp_packet(&data_ip).unwrap();
            assert!(data_pkt.flags.psh && data_pkt.flags.ack);
            assert_eq!(data_pkt.payload, b"HELLO_WARP");

            // 6. Reply with Type 4 PSH | ACK payload + FIN | ACK
            let reply_ip = WireGuardCrypto::create_ip_tcp_packet(
                syn.dst_ip,
                syn.src_ip,
                syn.dst_port,
                syn.src_port,
                srv_seq,
                data_pkt.seq.wrapping_add(data_pkt.payload.len() as u32),
                0x18, // PSH | ACK
                b"WARP_OK",
            );
            srv_seq = srv_seq.wrapping_add(7);
            let t4_reply = WireGuardCrypto::create_transport_data_packet(
                &srv_send_key,
                srv_ctr,
                sender_index,
                &reply_ip,
                client_id,
            )
            .unwrap();
            srv_ctr += 1;
            mock_udp.send_to(&t4_reply, peer_addr).await.unwrap();

            // Receive ACK for reply payload
            let (n, _) = mock_udp.recv_from(&mut buf).await.unwrap();
            let (_, r_ack_ip) =
                WireGuardCrypto::decrypt_transport_data_packet(&srv_recv_key, &buf[..n]).unwrap();
            let r_ack = WireGuardCrypto::parse_ip_tcp_packet(&r_ack_ip).unwrap();
            assert!(r_ack.flags.ack);

            let fin_ip = WireGuardCrypto::create_ip_tcp_packet(
                syn.dst_ip,
                syn.src_ip,
                syn.dst_port,
                syn.src_port,
                srv_seq,
                r_ack.seq,
                0x11, // FIN | ACK
                &[],
            );
            let t4_fin = WireGuardCrypto::create_transport_data_packet(
                &srv_send_key,
                srv_ctr,
                sender_index,
                &fin_ip,
                client_id,
            )
            .unwrap();
            mock_udp.send_to(&t4_fin, peer_addr).await.unwrap();
        });

        let (socks_port, shutdown_tx) = start_warp_tunnel_and_socks(
            client_priv,
            client_pub,
            server_pub,
            client_id,
            &mock_ep,
            "172.16.0.2/32",
            0,
            bs,
            br,
        )
        .await
        .unwrap();

        let mut cli = TcpStream::connect(("127.0.0.1", socks_port)).await.unwrap();
        cli.write_all(&[0x05, 0x01, 0x00]).await.unwrap();
        let mut g_resp = [0u8; 2];
        cli.read_exact(&mut g_resp).await.unwrap();
        assert_eq!(g_resp, [0x05, 0x00]);

        // CONNECT 149.154.167.50:443
        cli.write_all(&[0x05, 0x01, 0x00, 0x01, 149, 154, 167, 50, 0x01, 0xbb])
            .await
            .unwrap();
        let mut c_resp = [0u8; 10];
        cli.read_exact(&mut c_resp).await.unwrap();
        assert_eq!(c_resp[1], 0x00);

        cli.write_all(b"HELLO_WARP").await.unwrap();
        let mut out = [0u8; 7];
        cli.read_exact(&mut out).await.unwrap();
        assert_eq!(&out, b"WARP_OK");

        // Verify clean EOF after FIN
        let mut eof_buf = [0u8; 4];
        let eof_n = cli.read(&mut eof_buf).await.unwrap();
        assert_eq!(eof_n, 0);

        let _ = shutdown_tx.send(true);
        responder_task.await.unwrap();
    }
}
