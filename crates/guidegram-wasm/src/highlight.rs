/// `libprisma`-style zero-dependency multi-language syntax highlighter in pure Rust/WASM.
/// Emits packed `[kind_u32, utf16_start_u32, utf16_len_u32]` triples for colored spans.

pub const HL_KEYWORD: u32 = 1;
pub const HL_STRING: u32 = 2;
pub const HL_COMMENT: u32 = 3;
pub const HL_NUMBER: u32 = 4;
pub const HL_TYPE: u32 = 5;
pub const HL_FUNCTION: u32 = 6;
pub const HL_OPERATOR: u32 = 7;
pub const HL_PUNCTUATION: u32 = 8;
pub const HL_ATTRIBUTE: u32 = 9;
pub const HL_TAG: u32 = 10;
pub const HL_CONSTANT: u32 = 11;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Lang {
    TypeScript,
    Rust,
    Python,
    Json,
    Sql,
    Bash,
    Html,
    Css,
    Cpp,
    Go,
    Plain,
}

impl Lang {
    pub fn from_hint(hint: &str, code: &str) -> Self {
        let h = hint.trim().to_ascii_lowercase();
        match h.as_str() {
            "ts" | "tsx" | "typescript" | "js" | "jsx" | "javascript" | "mjs" | "cjs" => {
                Lang::TypeScript
            }
            "rs" | "rust" => Lang::Rust,
            "py" | "python" | "py3" => Lang::Python,
            "json" | "jsonc" | "json5" => Lang::Json,
            "sql" | "sqlite" | "postgres" | "postgresql" | "mysql" => Lang::Sql,
            "sh" | "bash" | "zsh" | "shell" | "fish" => Lang::Bash,
            "html" | "htm" | "xml" | "svg" => Lang::Html,
            "css" | "scss" | "less" => Lang::Css,
            "c" | "h" | "cpp" | "cc" | "cxx" | "hpp" | "c++" => Lang::Cpp,
            "go" | "golang" => Lang::Go,
            "" | "code" | "auto" | "text" | "plain" => Self::detect(code),
            _ => Self::detect(code),
        }
    }

    pub fn detect(code: &str) -> Self {
        let t = code.trim();
        if t.is_empty() {
            return Lang::Plain;
        }
        if (t.starts_with('{') || t.starts_with('['))
            && (t.contains("\":") || t.contains("\" :"))
        {
            return Lang::Json;
        }
        if t.starts_with("<!DOCTYPE")
            || t.starts_with("<!doctype")
            || t.starts_with("<html")
            || t.starts_with("<svg")
            || t.starts_with("<div")
            || t.starts_with("<?xml")
        {
            return Lang::Html;
        }
        if t.contains("fn main") || t.contains("let mut ") || t.contains("pub fn ") || t.contains("impl ") {
            return Lang::Rust;
        }
        if t.contains("package main") || t.contains("func ") && t.contains(":=") {
            return Lang::Go;
        }
        if t.contains("def ") && (t.contains("import ") || t.contains("self")) {
            return Lang::Python;
        }
        if t.contains("#include") || t.contains("std::") || t.contains("int main(") {
            return Lang::Cpp;
        }
        let upper_start = t
            .split_whitespace()
            .next()
            .unwrap_or("")
            .to_ascii_uppercase();
        if matches!(
            upper_start.as_str(),
            "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "CREATE" | "ALTER" | "DROP" | "WITH"
        ) {
            return Lang::Sql;
        }
        if t.starts_with("#!/") || t.starts_with("$ ") || t.contains("pnpm ") || t.contains("cargo ") {
            return Lang::Bash;
        }
        if t.contains("function ")
            || t.contains("const ")
            || t.contains("interface ")
            || t.contains("export ")
            || t.contains("=>")
        {
            return Lang::TypeScript;
        }
        if t.contains('{') && t.contains(':') && t.contains(';') && !t.contains("=>") {
            return Lang::Css;
        }
        Lang::Plain
    }
}

#[inline]
fn build_utf16_table(text: &str) -> Vec<u32> {
    let len = text.len();
    let mut utf16_at = vec![0u32; len + 1];
    let mut u16_pos = 0u32;
    for (byte_idx, ch) in text.char_indices() {
        utf16_at[byte_idx] = u16_pos;
        u16_pos += ch.len_utf16() as u32;
        for k in 1..ch.len_utf8() {
            utf16_at[byte_idx + k] = u16_pos;
        }
    }
    utf16_at[len] = u16_pos;
    utf16_at
}

#[inline]
fn push_tok(out: &mut Vec<u32>, utf16_at: &[u32], kind: u32, start: usize, end: usize) {
    if end > start {
        let u_start = utf16_at[start];
        let u_len = utf16_at[end] - u_start;
        if u_len > 0 {
            out.extend_from_slice(&[kind, u_start, u_len]);
        }
    }
}

fn is_keyword(lang: Lang, ident: &str) -> bool {
    match lang {
        Lang::TypeScript => matches!(
            ident,
            "async"
                | "await"
                | "break"
                | "case"
                | "catch"
                | "class"
                | "const"
                | "continue"
                | "debugger"
                | "default"
                | "delete"
                | "do"
                | "else"
                | "enum"
                | "export"
                | "extends"
                | "finally"
                | "for"
                | "from"
                | "function"
                | "if"
                | "implements"
                | "import"
                | "in"
                | "instanceof"
                | "interface"
                | "let"
                | "new"
                | "of"
                | "private"
                | "protected"
                | "public"
                | "readonly"
                | "return"
                | "static"
                | "super"
                | "switch"
                | "this"
                | "throw"
                | "try"
                | "type"
                | "typeof"
                | "var"
                | "void"
                | "while"
                | "with"
                | "yield"
                | "as"
        ),
        Lang::Rust => matches!(
            ident,
            "as" | "async"
                | "await"
                | "break"
                | "const"
                | "continue"
                | "crate"
                | "dyn"
                | "else"
                | "enum"
                | "extern"
                | "fn"
                | "for"
                | "if"
                | "impl"
                | "in"
                | "let"
                | "loop"
                | "match"
                | "mod"
                | "move"
                | "mut"
                | "pub"
                | "ref"
                | "return"
                | "self"
                | "Self"
                | "static"
                | "struct"
                | "super"
                | "trait"
                | "type"
                | "unsafe"
                | "use"
                | "where"
                | "while"
        ),
        Lang::Python => matches!(
            ident,
            "and"
                | "as"
                | "assert"
                | "async"
                | "await"
                | "break"
                | "class"
                | "continue"
                | "def"
                | "del"
                | "elif"
                | "else"
                | "except"
                | "finally"
                | "for"
                | "from"
                | "global"
                | "if"
                | "import"
                | "in"
                | "is"
                | "lambda"
                | "nonlocal"
                | "not"
                | "or"
                | "pass"
                | "raise"
                | "return"
                | "try"
                | "while"
                | "with"
                | "yield"
        ),
        Lang::Sql => {
            let up = ident.to_ascii_uppercase();
            matches!(
                up.as_str(),
                "SELECT"
                    | "FROM"
                    | "WHERE"
                    | "INSERT"
                    | "INTO"
                    | "VALUES"
                    | "UPDATE"
                    | "SET"
                    | "DELETE"
                    | "CREATE"
                    | "ALTER"
                    | "DROP"
                    | "TABLE"
                    | "INDEX"
                    | "VIEW"
                    | "JOIN"
                    | "LEFT"
                    | "RIGHT"
                    | "INNER"
                    | "OUTER"
                    | "ON"
                    | "AND"
                    | "OR"
                    | "NOT"
                    | "IN"
                    | "IS"
                    | "AS"
                    | "BY"
                    | "GROUP"
                    | "ORDER"
                    | "HAVING"
                    | "LIMIT"
                    | "OFFSET"
                    | "DISTINCT"
                    | "UNION"
                    | "CASE"
                    | "WHEN"
                    | "THEN"
                    | "ELSE"
                    | "END"
                    | "PRIMARY"
                    | "KEY"
                    | "FOREIGN"
                    | "REFERENCES"
                    | "IF"
                    | "EXISTS"
                    | "BEGIN"
                    | "COMMIT"
                    | "ROLLBACK"
                    | "VIRTUAL"
                    | "USING"
            )
        }
        Lang::Bash => matches!(
            ident,
            "if" | "then"
                | "else"
                | "elif"
                | "fi"
                | "for"
                | "while"
                | "until"
                | "do"
                | "done"
                | "case"
                | "esac"
                | "in"
                | "function"
                | "return"
                | "export"
                | "local"
                | "readonly"
                | "unset"
                | "sudo"
                | "echo"
                | "cd"
                | "exit"
                | "set"
                | "cargo"
                | "pnpm"
                | "npm"
                | "node"
                | "git"
                | "docker"
                | "curl"
        ),
        Lang::Cpp => matches!(
            ident,
            "alignas"
                | "alignof"
                | "auto"
                | "break"
                | "case"
                | "catch"
                | "class"
                | "const"
                | "constexpr"
                | "continue"
                | "default"
                | "delete"
                | "do"
                | "else"
                | "enum"
                | "explicit"
                | "extern"
                | "for"
                | "friend"
                | "goto"
                | "if"
                | "inline"
                | "namespace"
                | "new"
                | "noexcept"
                | "operator"
                | "private"
                | "protected"
                | "public"
                | "return"
                | "sizeof"
                | "static"
                | "struct"
                | "switch"
                | "template"
                | "this"
                | "throw"
                | "try"
                | "typedef"
                | "typename"
                | "union"
                | "using"
                | "virtual"
                | "volatile"
                | "while"
        ),
        Lang::Go => matches!(
            ident,
            "break"
                | "case"
                | "chan"
                | "const"
                | "continue"
                | "default"
                | "defer"
                | "else"
                | "fallthrough"
                | "for"
                | "func"
                | "go"
                | "goto"
                | "if"
                | "import"
                | "interface"
                | "map"
                | "package"
                | "range"
                | "return"
                | "select"
                | "struct"
                | "switch"
                | "type"
                | "var"
        ),
        Lang::Css => matches!(ident, "important" | "media" | "keyframes" | "import" | "from" | "to"),
        Lang::Json | Lang::Html | Lang::Plain => false,
    }
}

fn is_builtin_type(lang: Lang, ident: &str) -> bool {
    match lang {
        Lang::TypeScript => matches!(
            ident,
            "string"
                | "number"
                | "boolean"
                | "any"
                | "unknown"
                | "never"
                | "object"
                | "symbol"
                | "bigint"
                | "Promise"
                | "Array"
                | "Record"
                | "Map"
                | "Set"
                | "Partial"
                | "Required"
                | "React"
        ),
        Lang::Rust => matches!(
            ident,
            "bool"
                | "char"
                | "str"
                | "u8"
                | "u16"
                | "u32"
                | "u64"
                | "u128"
                | "usize"
                | "i8"
                | "i16"
                | "i32"
                | "i64"
                | "i128"
                | "isize"
                | "f32"
                | "f64"
                | "String"
                | "Vec"
                | "Option"
                | "Result"
                | "Box"
                | "Arc"
                | "Rc"
                | "RefCell"
                | "HashMap"
                | "BTreeMap"
                | "HashSet"
        ),
        Lang::Python => matches!(
            ident,
            "int" | "float" | "str" | "bool" | "list" | "dict" | "set" | "tuple" | "bytes" | "Any" | "Optional"
        ),
        Lang::Sql => {
            let up = ident.to_ascii_uppercase();
            matches!(
                up.as_str(),
                "INT" | "INTEGER" | "BIGINT" | "TEXT" | "VARCHAR" | "BLOB" | "REAL" | "BOOLEAN" | "TIMESTAMP" | "JSON" | "UUID"
            )
        }
        Lang::Cpp => matches!(
            ident,
            "void"
                | "bool"
                | "char"
                | "short"
                | "int"
                | "long"
                | "float"
                | "double"
                | "size_t"
                | "uint8_t"
                | "uint16_t"
                | "uint32_t"
                | "uint64_t"
                | "int32_t"
                | "int64_t"
                | "string"
                | "vector"
        ),
        Lang::Go => matches!(
            ident,
            "bool"
                | "byte"
                | "complex64"
                | "complex128"
                | "error"
                | "float32"
                | "float64"
                | "int"
                | "int8"
                | "int16"
                | "int32"
                | "int64"
                | "rune"
                | "string"
                | "uint"
                | "uint8"
                | "uint16"
                | "uint32"
                | "uint64"
                | "uintptr"
                | "any"
        ),
        _ => false,
    }
}

fn is_constant(lang: Lang, ident: &str) -> bool {
    if matches!(ident, "true" | "false" | "null" | "undefined" | "NaN" | "Infinity" | "TRUE" | "FALSE" | "NULL") {
        return true;
    }
    match lang {
        Lang::Rust => matches!(ident, "None" | "Some" | "Ok" | "Err"),
        Lang::Python => matches!(ident, "True" | "False" | "None"),
        Lang::Go => matches!(ident, "nil" | "iota"),
        Lang::Cpp => matches!(ident, "nullptr"),
        _ => false,
    }
}

fn scan_quoted_string(bytes: &[u8], start: usize, quote: u8, multiline: bool) -> usize {
    let len = bytes.len();
    let mut i = start + 1;
    while i < len {
        let b = bytes[i];
        if b == b'\\' && i + 1 < len {
            i += 2;
            continue;
        }
        if !multiline && b == b'\n' {
            return i;
        }
        if b == quote {
            return i + 1;
        }
        i += 1;
    }
    len
}

fn highlight_html(code: &str, bytes: &[u8], utf16_at: &[u32], out: &mut Vec<u32>) {
    let len = bytes.len();
    let mut i = 0usize;
    while i < len {
        if i + 4 <= len && &bytes[i..i + 4] == b"<!--" {
            let end = code[i + 4..].find("-->").map(|r| i + 4 + r + 3).unwrap_or(len);
            push_tok(out, utf16_at, HL_COMMENT, i, end);
            i = end;
            continue;
        }
        if bytes[i] == b'<' {
            let tag_open = i;
            let mut j = i + 1;
            if j < len && (bytes[j] == b'/' || bytes[j] == b'!' || bytes[j] == b'?') {
                j += 1;
            }
            push_tok(out, utf16_at, HL_PUNCTUATION, tag_open, j);
            let name_start = j;
            while j < len && (bytes[j].is_ascii_alphanumeric() || matches!(bytes[j], b'-' | b'_' | b':')) {
                j += 1;
            }
            if j > name_start {
                push_tok(out, utf16_at, HL_TAG, name_start, j);
            }
            // Scan attributes inside tag until '>'
            while j < len && bytes[j] != b'>' {
                let b = bytes[j];
                if b.is_ascii_whitespace() {
                    j += 1;
                    continue;
                }
                if b == b'"' || b == b'\'' {
                    let s_end = scan_quoted_string(bytes, j, b, true);
                    push_tok(out, utf16_at, HL_STRING, j, s_end);
                    j = s_end;
                    continue;
                }
                if b == b'/' || b == b'=' || b == b'?' {
                    push_tok(out, utf16_at, HL_PUNCTUATION, j, j + 1);
                    j += 1;
                    continue;
                }
                if b.is_ascii_alphabetic() || b == b'_' || b == b'@' || b == b':' {
                    let a_start = j;
                    while j < len && (bytes[j].is_ascii_alphanumeric() || matches!(bytes[j], b'-' | b'_' | b':' | b'.')) {
                        j += 1;
                    }
                    push_tok(out, utf16_at, HL_ATTRIBUTE, a_start, j);
                    continue;
                }
                j += 1;
            }
            if j < len && bytes[j] == b'>' {
                push_tok(out, utf16_at, HL_PUNCTUATION, j, j + 1);
                j += 1;
            }
            i = j;
            continue;
        }
        let ch_len = code[i..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
        i += ch_len;
    }
}

pub fn highlight_code_packed(code: &str, lang_hint: &str, out: &mut Vec<u32>) {
    out.clear();
    if code.is_empty() {
        return;
    }

    let bytes = code.as_bytes();
    let len = bytes.len();
    let utf16_at = build_utf16_table(code);
    let lang = Lang::from_hint(lang_hint, code);

    if lang == Lang::Html {
        highlight_html(code, bytes, &utf16_at, out);
        return;
    }

    let mut i = 0usize;
    while i < len {
        let b = bytes[i];

        if b.is_ascii_whitespace() {
            i += 1;
            continue;
        }

        // Line comments
        if (b == b'/' && i + 1 < len && bytes[i + 1] == b'/' && !matches!(lang, Lang::Python | Lang::Sql | Lang::Bash | Lang::Json))
            || (b == b'#' && matches!(lang, Lang::Python | Lang::Bash | Lang::Plain))
            || (b == b'-' && i + 1 < len && bytes[i + 1] == b'-' && lang == Lang::Sql)
        {
            let mut j = i;
            while j < len && bytes[j] != b'\n' {
                j += 1;
            }
            push_tok(out, &utf16_at, HL_COMMENT, i, j);
            i = j;
            continue;
        }

        // Block comments /* ... */
        if b == b'/' && i + 1 < len && bytes[i + 1] == b'*' {
            let end = code[i + 2..]
                .find("*/")
                .map(|r| i + 2 + r + 2)
                .unwrap_or(len);
            push_tok(out, &utf16_at, HL_COMMENT, i, end);
            i = end;
            continue;
        }

        // Rust attributes #[...] / #![...] or C/C++ preprocessor #include
        if b == b'#' && lang == Lang::Rust && i + 1 < len && (bytes[i + 1] == b'[' || (bytes[i + 1] == b'!' && i + 2 < len && bytes[i + 2] == b'[')) {
            let mut j = i + 2;
            let mut depth = 1usize;
            while j < len && depth > 0 {
                if bytes[j] == b'[' {
                    depth += 1;
                } else if bytes[j] == b']' {
                    depth -= 1;
                }
                j += 1;
            }
            push_tok(out, &utf16_at, HL_ATTRIBUTE, i, j);
            i = j;
            continue;
        }
        if b == b'#' && lang == Lang::Cpp {
            let mut j = i + 1;
            while j < len && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_') {
                j += 1;
            }
            push_tok(out, &utf16_at, HL_ATTRIBUTE, i, j);
            i = j;
            continue;
        }

        // Decorators @foo (TS/Python/CSS @media)
        if b == b'@' && i + 1 < len && bytes[i + 1].is_ascii_alphabetic() {
            let mut j = i + 1;
            while j < len && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_' || bytes[j] == b'-') {
                j += 1;
            }
            push_tok(out, &utf16_at, HL_ATTRIBUTE, i, j);
            i = j;
            continue;
        }

        // Python triple-quoted strings
        if lang == Lang::Python && i + 3 <= len && (&bytes[i..i + 3] == b"\"\"\"" || &bytes[i..i + 3] == b"'''") {
            let delim = &code[i..i + 3];
            let end = code[i + 3..].find(delim).map(|r| i + 3 + r + 3).unwrap_or(len);
            push_tok(out, &utf16_at, HL_STRING, i, end);
            i = end;
            continue;
        }

        // Quoted strings
        if b == b'"' || b == b'\'' || (b == b'`' && matches!(lang, Lang::TypeScript | Lang::Go | Lang::Bash | Lang::Sql)) {
            let multiline = b == b'`' || lang == Lang::Css;
            let end = scan_quoted_string(bytes, i, b, multiline);
            if lang == Lang::Json && b == b'"' {
                // Check if JSON object key: followed by optional whitespace and ':'
                let mut k = end;
                while k < len && (bytes[k] == b' ' || bytes[k] == b'\t') {
                    k += 1;
                }
                if k < len && bytes[k] == b':' {
                    push_tok(out, &utf16_at, HL_ATTRIBUTE, i, end);
                    i = end;
                    continue;
                }
            }
            push_tok(out, &utf16_at, HL_STRING, i, end);
            i = end;
            continue;
        }

        // Bash $VAR / ${VAR}
        if lang == Lang::Bash && b == b'$' && i + 1 < len {
            let mut j = i + 1;
            if bytes[j] == b'{' {
                while j < len && bytes[j] != b'}' && bytes[j] != b'\n' {
                    j += 1;
                }
                if j < len && bytes[j] == b'}' {
                    j += 1;
                }
            } else {
                while j < len && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_') {
                    j += 1;
                }
            }
            if j > i + 1 {
                push_tok(out, &utf16_at, HL_ATTRIBUTE, i, j);
                i = j;
                continue;
            }
        }

        // Numbers (hex, binary, decimal, float, CSS units)
        if b.is_ascii_digit() || (b == b'.' && i + 1 < len && bytes[i + 1].is_ascii_digit()) {
            let mut j = i + 1;
            if b == b'0' && j < len && matches!(bytes[j], b'x' | b'X' | b'b' | b'B' | b'o' | b'O') {
                j += 1;
                while j < len && (bytes[j].is_ascii_hexdigit() || bytes[j] == b'_') {
                    j += 1;
                }
            } else {
                while j < len && (bytes[j].is_ascii_digit() || bytes[j] == b'_' || bytes[j] == b'.') {
                    if bytes[j] == b'.' && (j + 1 >= len || !bytes[j + 1].is_ascii_digit()) {
                        break;
                    }
                    j += 1;
                }
                if j < len && (bytes[j] == b'e' || bytes[j] == b'E') {
                    let mut exp_end = j + 1;
                    if exp_end < len && (bytes[exp_end] == b'+' || bytes[exp_end] == b'-') {
                        exp_end += 1;
                    }
                    if exp_end < len && bytes[exp_end].is_ascii_digit() {
                        j = exp_end;
                        while j < len && bytes[j].is_ascii_digit() {
                            j += 1;
                        }
                    }
                }
            }
            // Optional unit or Rust integer suffix (px, rem, em, u32, usize, f64, n)
            while j < len && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'%') {
                j += 1;
            }
            push_tok(out, &utf16_at, HL_NUMBER, i, j);
            i = j;
            continue;
        }

        // Identifiers, keywords, types, functions, constants
        if b.is_ascii_alphabetic() || b == b'_' {
            let mut j = i + 1;
            while j < len && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_' || (lang == Lang::Css && bytes[j] == b'-')) {
                j += 1;
            }
            let ident = &code[i..j];
            // Check lookahead for '(' or '!' (Rust macro) or ':' (CSS prop)
            let mut k = j;
            while k < len && (bytes[k] == b' ' || bytes[k] == b'\t') {
                k += 1;
            }
            let is_call = k < len && (bytes[k] == b'(' || (lang == Lang::Rust && bytes[k] == b'!'));
            let is_css_prop = lang == Lang::Css && k < len && bytes[k] == b':';

            let kind = if is_keyword(lang, ident) {
                HL_KEYWORD
            } else if is_constant(lang, ident) {
                HL_CONSTANT
            } else if is_builtin_type(lang, ident) {
                HL_TYPE
            } else if is_css_prop {
                HL_ATTRIBUTE
            } else if is_call {
                HL_FUNCTION
            } else if ident.bytes().next().map(|c| c.is_ascii_uppercase()).unwrap_or(false) {
                if ident.len() > 1 && ident.bytes().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == b'_') {
                    HL_CONSTANT
                } else {
                    HL_TYPE
                }
            } else {
                0
            };

            if kind != 0 {
                push_tok(out, &utf16_at, kind, i, j);
            }
            i = j;
            continue;
        }

        // Operators
        if matches!(b, b'=' | b'+' | b'-' | b'*' | b'/' | b'%' | b'<' | b'>' | b'!' | b'&' | b'|' | b'^' | b'~' | b'?') {
            let mut j = i + 1;
            while j < len && matches!(bytes[j], b'=' | b'>' | b'<' | b'&' | b'|' | b'+' | b'-' | b':' | b'?') && j - i < 3 {
                j += 1;
            }
            push_tok(out, &utf16_at, HL_OPERATOR, i, j);
            i = j;
            continue;
        }

        // Punctuation
        if matches!(b, b'{' | b'}' | b'(' | b')' | b'[' | b']' | b';' | b',' | b'.' | b':') {
            let mut j = i + 1;
            if b == b':' && j < len && bytes[j] == b':' {
                j += 1;
                push_tok(out, &utf16_at, HL_OPERATOR, i, j);
            } else {
                push_tok(out, &utf16_at, HL_PUNCTUATION, i, j);
            }
            i = j;
            continue;
        }

        let ch_len = code[i..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
        i += ch_len;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_highlight_rust_and_ts() {
        let mut out = Vec::new();
        highlight_code_packed("pub fn add(a: u32) -> u32 { a + 1 } // 🚀", "rust", &mut out);
        assert_eq!(out.len() % 3, 0);
        let kinds: Vec<u32> = out.chunks_exact(3).map(|c| c[0]).collect();
        assert!(kinds.contains(&HL_KEYWORD));
        assert!(kinds.contains(&HL_FUNCTION));
        assert!(kinds.contains(&HL_TYPE));
        assert!(kinds.contains(&HL_NUMBER));
        assert!(kinds.contains(&HL_COMMENT));
    }

    #[test]
    fn test_highlight_json_and_sql_and_html() {
        let mut out = Vec::new();
        highlight_code_packed("{\"ok\": true, \"count\": 42}", "json", &mut out);
        let json_kinds: Vec<u32> = out.chunks_exact(3).map(|c| c[0]).collect();
        assert!(json_kinds.contains(&HL_ATTRIBUTE));
        assert!(json_kinds.contains(&HL_CONSTANT));
        assert!(json_kinds.contains(&HL_NUMBER));

        highlight_code_packed("SELECT id FROM users WHERE active = 1 -- note", "sql", &mut out);
        let sql_kinds: Vec<u32> = out.chunks_exact(3).map(|c| c[0]).collect();
        assert!(sql_kinds.contains(&HL_KEYWORD));
        assert!(sql_kinds.contains(&HL_COMMENT));

        highlight_code_packed("<div class=\"box\">hi</div>", "html", &mut out);
        let html_kinds: Vec<u32> = out.chunks_exact(3).map(|c| c[0]).collect();
        assert!(html_kinds.contains(&HL_TAG));
        assert!(html_kinds.contains(&HL_ATTRIBUTE));
        assert!(html_kinds.contains(&HL_STRING));
    }
}
