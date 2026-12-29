use crate::services::link_preview::WebPagePreview;
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct InstantViewRichText {
    pub text: String,
    #[serde(rename = "type", skip_serializing_if = "Option::is_none")]
    pub text_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<InstantViewRichText>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct InstantViewBlock {
    #[serde(rename = "type")]
    pub block_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rich_text: Option<Vec<InstantViewRichText>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub author: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub caption: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub items: Option<Vec<Value>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ordered: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rows: Option<Vec<Vec<String>>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct InstantViewArticle {
    pub url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub webpage_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub site_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub author: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub publish_date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub published_date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub views: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hash: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rtl: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_rtl: Option<bool>,
    pub blocks: Vec<InstantViewBlock>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub raw_html_sanitized: Option<String>,
}

fn tl_type(val: &Value) -> Option<&str> {
    val.get("_")
        .and_then(|v| v.as_str())
        .or_else(|| val.get("className").and_then(|v| v.as_str()))
        .or_else(|| val.get("type").and_then(|v| v.as_str()))
}

fn unwrap_webpage(val: &Value) -> &Value {
    if let Some(wp) = val.get("webpage") {
        return wp;
    }
    if let Some(media) = val.get("media") {
        if let Some(wp) = media.get("webpage") {
            return wp;
        }
    }
    val
}

fn value_as_string(v: &Value) -> Option<String> {
    match v {
        Value::String(s) => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        _ => None,
    }
}

fn contains_rtl_script(s: &str) -> bool {
    s.chars().any(|c| {
        ('\u{0590}'..='\u{05FF}').contains(&c)
            || ('\u{0600}'..='\u{06FF}').contains(&c)
            || ('\u{0750}'..='\u{077F}').contains(&c)
            || ('\u{FB50}'..='\u{FDFF}').contains(&c)
            || ('\u{FE70}'..='\u{FEFF}').contains(&c)
    })
}

pub fn parse_rich_text(rich_text: &Value) -> String {
    if rich_text.is_null() {
        return String::new();
    }
    if let Some(s) = rich_text.as_str() {
        return s.to_string();
    }

    match tl_type(rich_text).unwrap_or("") {
        "richTextPlain" | "Plain" => rich_text
            .get("text")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        "richTextBold"
        | "richTextItalic"
        | "richTextUnderline"
        | "richTextStrike"
        | "richTextFixed"
        | "richTextSubscript"
        | "richTextSuperscript"
        | "richTextMark"
        | "richTextPhone"
        | "richTextAnchor"
        | "richTextUrl"
        | "richTextEmail"
        | "Bold"
        | "Italic"
        | "Underline"
        | "Strike"
        | "Fixed"
        | "Subscript"
        | "Superscript"
        | "Mark"
        | "Phone"
        | "Anchor"
        | "Url"
        | "Email" => rich_text.get("text").map(parse_rich_text).unwrap_or_default(),
        "richTextConcat" | "Concat" => rich_text
            .get("texts")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().map(parse_rich_text).collect::<String>())
            .unwrap_or_default(),
        _ => rich_text.get("text").map(parse_rich_text).unwrap_or_default(),
    }
}

pub fn extract_rich_text_tokens(rich_text: &Value) -> Vec<InstantViewRichText> {
    if rich_text.is_null() {
        return Vec::new();
    }
    if let Some(s) = rich_text.as_str() {
        return vec![InstantViewRichText {
            text: s.to_string(),
            text_type: Some("plain".to_string()),
            url: None,
            children: None,
        }];
    }

    let ty = tl_type(rich_text).unwrap_or("");
    let inner_text = || rich_text.get("text").map(parse_rich_text).unwrap_or_default();

    match ty {
        "richTextPlain" | "Plain" => vec![InstantViewRichText {
            text: rich_text
                .get("text")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
            text_type: Some("plain".to_string()),
            url: None,
            children: None,
        }],
        "richTextBold" | "Bold" => vec![InstantViewRichText {
            text: inner_text(),
            text_type: Some("bold".to_string()),
            url: None,
            children: None,
        }],
        "richTextItalic" | "Italic" => vec![InstantViewRichText {
            text: inner_text(),
            text_type: Some("italic".to_string()),
            url: None,
            children: None,
        }],
        "richTextUnderline" | "Underline" => vec![InstantViewRichText {
            text: inner_text(),
            text_type: Some("underline".to_string()),
            url: None,
            children: None,
        }],
        "richTextStrike" | "Strike" => vec![InstantViewRichText {
            text: inner_text(),
            text_type: Some("strike".to_string()),
            url: None,
            children: None,
        }],
        "richTextFixed" | "Fixed" => vec![InstantViewRichText {
            text: inner_text(),
            text_type: Some("code".to_string()),
            url: None,
            children: None,
        }],
        "richTextUrl" | "Url" => vec![InstantViewRichText {
            text: inner_text(),
            text_type: Some("url".to_string()),
            url: rich_text
                .get("url")
                .and_then(|v| v.as_str())
                .map(str::to_string),
            children: None,
        }],
        "richTextEmail" | "Email" => {
            let txt = inner_text();
            let email = rich_text
                .get("email")
                .and_then(|v| v.as_str())
                .unwrap_or(&txt);
            vec![InstantViewRichText {
                text: txt.clone(),
                text_type: Some("email".to_string()),
                url: Some(format!("mailto:{email}")),
                children: None,
            }]
        }
        "richTextConcat" | "Concat" => {
            let mut tokens = Vec::new();
            if let Some(arr) = rich_text.get("texts").and_then(|v| v.as_array()) {
                for t in arr {
                    tokens.extend(extract_rich_text_tokens(t));
                }
            }
            tokens
        }
        _ => {
            let fallback = parse_rich_text(rich_text);
            if fallback.is_empty() {
                Vec::new()
            } else {
                vec![InstantViewRichText {
                    text: fallback,
                    text_type: Some("plain".to_string()),
                    url: None,
                    children: None,
                }]
            }
        }
    }
}

fn parse_caption_text(caption_val: &Value) -> Option<String> {
    if caption_val.is_null() {
        return None;
    }
    let text = if let Some(inner) = caption_val.get("text") {
        let primary = parse_rich_text(inner);
        if !primary.is_empty() {
            primary
        } else {
            caption_val
                .get("credit")
                .map(parse_rich_text)
                .unwrap_or_default()
        }
    } else {
        parse_rich_text(caption_val)
    };
    if text.trim().is_empty() {
        None
    } else {
        Some(text)
    }
}

pub fn parse_mtproto_page_to_article(url: &str, raw_webpage: &Value) -> Option<InstantViewArticle> {
    let webpage = unwrap_webpage(raw_webpage);
    if webpage.is_null() {
        return None;
    }

    let cached_page = webpage
        .get("cached_page")
        .or_else(|| webpage.get("cachedPage"))?;
    if cached_page.is_null() {
        return None;
    }

    let webpage_photo_url = webpage
        .get("photo")
        .and_then(|p| p.get("url").and_then(|u| u.as_str()))
        .map(str::to_string);

    let mut blocks = Vec::new();
    let page_blocks = cached_page
        .get("blocks")
        .and_then(|v| v.as_array())
        .map(|a| a.as_slice())
        .unwrap_or(&[]);

    for block in page_blocks {
        let b_type = tl_type(block).unwrap_or("");
        match b_type {
            "pageBlockTitle" | "Title" => {
                let text_node = block.get("text").unwrap_or(&Value::Null);
                blocks.push(InstantViewBlock {
                    block_type: "title".to_string(),
                    text: Some(parse_rich_text(text_node)),
                    rich_text: Some(extract_rich_text_tokens(text_node)),
                    ..Default::default()
                });
            }
            "pageBlockSubtitle" | "Subtitle" => {
                let text_node = block.get("text").unwrap_or(&Value::Null);
                blocks.push(InstantViewBlock {
                    block_type: "subtitle".to_string(),
                    text: Some(parse_rich_text(text_node)),
                    rich_text: Some(extract_rich_text_tokens(text_node)),
                    ..Default::default()
                });
            }
            "pageBlockHeader" | "Header" => {
                let text_node = block.get("text").unwrap_or(&Value::Null);
                blocks.push(InstantViewBlock {
                    block_type: "header".to_string(),
                    text: Some(parse_rich_text(text_node)),
                    rich_text: Some(extract_rich_text_tokens(text_node)),
                    ..Default::default()
                });
            }
            "pageBlockSubheader" | "Subheader" => {
                let text_node = block.get("text").unwrap_or(&Value::Null);
                blocks.push(InstantViewBlock {
                    block_type: "subheader".to_string(),
                    text: Some(parse_rich_text(text_node)),
                    rich_text: Some(extract_rich_text_tokens(text_node)),
                    ..Default::default()
                });
            }
            "pageBlockParagraph" | "Paragraph" => {
                let text_node = block.get("text").unwrap_or(&Value::Null);
                blocks.push(InstantViewBlock {
                    block_type: "paragraph".to_string(),
                    text: Some(parse_rich_text(text_node)),
                    rich_text: Some(extract_rich_text_tokens(text_node)),
                    ..Default::default()
                });
            }
            "pageBlockPreformatted" | "Preformatted" => {
                let text_node = block.get("text").unwrap_or(&Value::Null);
                blocks.push(InstantViewBlock {
                    block_type: "preformatted".to_string(),
                    text: Some(parse_rich_text(text_node)),
                    language: block
                        .get("language")
                        .and_then(|v| v.as_str())
                        .map(str::to_string),
                    ..Default::default()
                });
            }
            "pageBlockBlockquote" | "Blockquote" => {
                let text_node = block.get("text").unwrap_or(&Value::Null);
                blocks.push(InstantViewBlock {
                    block_type: "blockquote".to_string(),
                    text: Some(parse_rich_text(text_node)),
                    caption: block.get("caption").and_then(parse_caption_text),
                    ..Default::default()
                });
            }
            "pageBlockPullquote" | "Pullquote" => {
                let text_node = block.get("text").unwrap_or(&Value::Null);
                blocks.push(InstantViewBlock {
                    block_type: "pullquote".to_string(),
                    text: Some(parse_rich_text(text_node)),
                    caption: block.get("caption").and_then(parse_caption_text),
                    ..Default::default()
                });
            }
            "pageBlockDivider" | "Divider" => {
                blocks.push(InstantViewBlock {
                    block_type: "divider".to_string(),
                    ..Default::default()
                });
            }
            "pageBlockAuthorDate" | "AuthorDate" => {
                let author_text = block.get("author").map(parse_rich_text);
                let date = block.get("published_date")
                    .or_else(|| block.get("publishedDate"))
                    .or_else(|| block.get("date"))
                    .and_then(|v| v.as_i64());
                blocks.push(InstantViewBlock {
                    block_type: "author_date".to_string(),
                    author: author_text,
                    date,
                    ..Default::default()
                });
            }
            "pageBlockList" | "pageBlockOrderedList" | "List" | "OrderedList" => {
                let ordered = b_type == "pageBlockOrderedList" || b_type == "OrderedList";
                let mut items = Vec::new();
                if let Some(arr) = block.get("items").and_then(|v| v.as_array()) {
                    for it in arr {
                        if let Some(text_node) = it.get("text") {
                            let tokens = extract_rich_text_tokens(text_node);
                            if !tokens.is_empty() {
                                if let Ok(v) = serde_json::to_value(&tokens) {
                                    items.push(v);
                                    continue;
                                }
                            }
                        }
                        if let Some(s) = it.as_str() {
                            if let Ok(v) = serde_json::to_value(vec![InstantViewRichText {
                                text: s.to_string(),
                                text_type: Some("plain".to_string()),
                                url: None,
                                children: None,
                            }]) {
                                items.push(v);
                                continue;
                            }
                        }
                        let txt = parse_rich_text(it);
                        items.push(Value::String(txt));
                    }
                }
                blocks.push(InstantViewBlock {
                    block_type: "list".to_string(),
                    ordered: Some(ordered),
                    items: Some(items),
                    ..Default::default()
                });
            }
            "pageBlockPhoto" | "Photo" => {
                let block_url = block
                    .get("url")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
                    .or_else(|| webpage_photo_url.clone());
                blocks.push(InstantViewBlock {
                    block_type: "photo".to_string(),
                    caption: block.get("caption").and_then(parse_caption_text),
                    url: block_url,
                    ..Default::default()
                });
            }
            "pageBlockCover" | "Cover" => {
                if let Some(cover) = block.get("cover") {
                    if matches!(tl_type(cover), Some("pageBlockPhoto") | Some("Photo")) {
                        let cover_url = cover
                            .get("url")
                            .and_then(|v| v.as_str())
                            .map(str::to_string)
                            .or_else(|| webpage_photo_url.clone());
                        blocks.push(InstantViewBlock {
                            block_type: "photo".to_string(),
                            caption: cover.get("caption").and_then(parse_caption_text),
                            url: cover_url,
                            ..Default::default()
                        });
                    }
                }
            }
            "pageBlockTable" | "Table" => {
                let mut rows = Vec::new();
                if let Some(row_arr) = block.get("rows").and_then(|v| v.as_array()) {
                    for r in row_arr {
                        let mut cells = Vec::new();
                        if let Some(cell_arr) = r.get("cells").and_then(|v| v.as_array()) {
                            for c in cell_arr {
                                let cell_val = c.get("text").unwrap_or(c);
                                cells.push(parse_rich_text(cell_val));
                            }
                        }
                        rows.push(cells);
                    }
                }
                blocks.push(InstantViewBlock {
                    block_type: "table".to_string(),
                    rows: Some(rows),
                    ..Default::default()
                });
            }
            _ => {
                if let Some(text_node) = block.get("text") {
                    let txt = parse_rich_text(text_node);
                    if !txt.is_empty() {
                        blocks.push(InstantViewBlock {
                            block_type: "paragraph".to_string(),
                            text: Some(txt),
                            ..Default::default()
                        });
                    }
                }
            }
        }
    }

    let flags = cached_page
        .get("flags")
        .and_then(|v| v.as_i64())
        .unwrap_or(0);
    let is_rtl = cached_page
        .get("rtl")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
        || (flags & 2) != 0
        || blocks
            .iter()
            .any(|b| b.text.as_deref().is_some_and(contains_rtl_script));

    let title = webpage
        .get("title")
        .and_then(|v| v.as_str())
        .map(str::to_string)
        .or_else(|| {
            blocks
                .iter()
                .find(|b| b.block_type == "title")
                .and_then(|b| b.text.clone())
        });
    let subtitle = blocks
        .iter()
        .find(|b| b.block_type == "subtitle")
        .and_then(|b| b.text.clone());
    let author = webpage
        .get("author")
        .and_then(|v| v.as_str())
        .map(str::to_string)
        .or_else(|| {
            blocks
                .iter()
                .find(|b| b.block_type == "author_date")
                .and_then(|b| b.author.clone())
        });
    let publish_date = blocks
        .iter()
        .find(|b| b.block_type == "author_date")
        .and_then(|b| b.date);

    Some(InstantViewArticle {
        url: webpage
            .get("url")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or(url)
            .to_string(),
        webpage_id: webpage.get("id").and_then(value_as_string),
        site_name: webpage
            .get("site_name")
            .or_else(|| webpage.get("siteName"))
            .and_then(|v| v.as_str())
            .map(str::to_string),
        title,
        subtitle,
        description: webpage
            .get("description")
            .and_then(|v| v.as_str())
            .map(str::to_string),
        author,
        publish_date,
        published_date: publish_date,
        views: cached_page.get("views").and_then(|v| v.as_i64()),
        hash: webpage.get("hash").and_then(value_as_string),
        rtl: Some(is_rtl),
        is_rtl: Some(is_rtl),
        blocks,
        raw_html_sanitized: None,
    })
}

pub fn parse_mtproto_webpage_preview(target_url: &str, raw_response: &Value) -> Option<WebPagePreview> {
    let webpage = unwrap_webpage(raw_response);
    if webpage.is_null() {
        return None;
    }

    let ty = tl_type(webpage).unwrap_or("");
    if ty == "webPageEmpty" || ty == "Empty" {
        return None;
    }

    let final_url = webpage
        .get("url")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .unwrap_or(target_url)
        .to_string();

    let title = webpage
        .get("title")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let description = webpage
        .get("description")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let site_name = webpage
        .get("site_name")
        .or_else(|| webpage.get("siteName"))
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let display_url = webpage
        .get("display_url")
        .or_else(|| webpage.get("displayUrl"))
        .and_then(|v| v.as_str())
        .and_then(|s| s.split('/').next())
        .map(|s| s.trim_start_matches("www.").to_string());
    let domain = display_url.or_else(|| {
        url::Url::parse(&final_url)
            .ok()
            .and_then(|u| u.host_str().map(|h| h.trim_start_matches("www.").to_string()))
    });

    let photo_url = webpage
        .get("photo")
        .and_then(|p| p.get("url").and_then(|v| v.as_str()))
        .map(str::to_string)
        .or_else(|| {
            webpage
                .get("photo")
                .and_then(|p| p.get("id"))
                .and_then(value_as_string)
                .map(|id| format!("telegram-photo://{id}"))
        });

    let iv_article = parse_mtproto_page_to_article(&final_url, webpage);
    let has_iv = iv_article.as_ref().is_some_and(|a| !a.blocks.is_empty());

    if title.is_none() && description.is_none() && photo_url.is_none() && !has_iv {
        return None;
    }

    Some(WebPagePreview {
        url: final_url,
        site_name,
        title,
        description,
        photo_url: photo_url.clone(),
        image: photo_url,
        domain,
        favicon: None,
        has_instant_view: if has_iv { Some(true) } else { None },
        instant_view_article: iv_article.and_then(|a| serde_json::to_value(a).ok()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_instant_view_article_and_rich_text_parsing() {
        let webpage = json!({
            "_": "webPage",
            "id": 9876543210_i64,
            "url": "https://telegra.ph/Guidegram-Native-Rust-01",
            "site_name": "Telegraph",
            "title": "Guidegram Native Architecture",
            "description": "Zero-sidecar Tauri v2 shell",
            "cached_page": {
                "_": "page",
                "flags": 0,
                "views": 420,
                "blocks": [
                    {
                        "_": "pageBlockTitle",
                        "text": { "_": "richTextPlain", "text": "Guidegram Native Architecture" }
                    },
                    {
                        "_": "pageBlockAuthorDate",
                        "author": { "_": "richTextPlain", "text": "Dr. Ershad" },
                        "published_date": 1766900000
                    },
                    {
                        "_": "pageBlockParagraph",
                        "text": {
                            "_": "richTextConcat",
                            "texts": [
                                { "_": "richTextPlain", "text": "Built with " },
                                { "_": "richTextBold", "text": { "_": "richTextPlain", "text": "Rust" } },
                                { "_": "richTextPlain", "text": " and " },
                                { "_": "richTextUrl", "text": { "_": "richTextPlain", "text": "Tauri" }, "url": "https://tauri.app" }
                            ]
                        }
                    },
                    {
                        "_": "pageBlockList",
                        "items": [
                            { "_": "pageBlockListItem", "text": { "_": "richTextPlain", "text": "WAL SQLite" } }
                        ]
                    },
                    { "_": "pageBlockDivider" },
                    {
                        "_": "pageBlockTable",
                        "rows": [
                            { "cells": [{ "text": { "_": "richTextPlain", "text": "Metric" } }, { "text": { "_": "richTextPlain", "text": "Value" } }] }
                        ]
                    }
                ]
            }
        });

        let article = parse_mtproto_page_to_article("https://telegra.ph/Guidegram-Native-Rust-01", &webpage)
            .expect("article parsed");
        assert_eq!(article.title.as_deref(), Some("Guidegram Native Architecture"));
        assert_eq!(article.author.as_deref(), Some("Dr. Ershad"));
        assert_eq!(article.publish_date, Some(1766900000));
        assert_eq!(article.views, Some(420));
        assert_eq!(article.rtl, Some(false));
        assert_eq!(article.blocks.len(), 6);
        assert_eq!(article.blocks[2].block_type, "paragraph");
        assert_eq!(article.blocks[2].text.as_deref(), Some("Built with Rust and Tauri"));
        assert_eq!(article.blocks[2].rich_text.as_ref().unwrap().len(), 4);
        assert_eq!(article.blocks[5].rows.as_ref().unwrap()[0], vec!["Metric", "Value"]);

        let preview = parse_mtproto_webpage_preview("https://telegra.ph/Guidegram-Native-Rust-01", &webpage)
            .expect("preview parsed");
        assert_eq!(preview.has_instant_view, Some(true));
        assert!(preview.instant_view_article.is_some());
        assert_eq!(preview.site_name.as_deref(), Some("Telegraph"));
    }
}
