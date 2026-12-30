/// `tmath`-inspired pure-Rust TeX-to-semantic-MathML renderer with strict XSS escaping
/// and recursion/size bounds.

const MAX_DEPTH: usize = 32;
const MAX_INPUT_BYTES: usize = 16_384;

fn escape_html(s: &str, out: &mut String) {
    for ch in s.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            c => out.push(c),
        }
    }
}

fn wrap_mrow(inner: &str) -> String {
    if inner.is_empty() {
        "<mrow></mrow>".to_string()
    } else if inner.starts_with("<mrow>") && inner.ends_with("</mrow>") {
        inner.to_string()
    } else {
        format!("<mrow>{}</mrow>", inner)
    }
}

fn symbol_lookup(cmd: &str) -> Option<(&'static str, &'static str)> {
    // Returns (tag_name: "mi" | "mo" | "mspace", content)
    Some(match cmd {
        // Greek lowercase
        "alpha" => ("mi", "α"),
        "beta" => ("mi", "β"),
        "gamma" => ("mi", "γ"),
        "delta" => ("mi", "δ"),
        "epsilon" => ("mi", "ϵ"),
        "varepsilon" => ("mi", "ε"),
        "zeta" => ("mi", "ζ"),
        "eta" => ("mi", "η"),
        "theta" => ("mi", "θ"),
        "vartheta" => ("mi", "ϑ"),
        "iota" => ("mi", "ι"),
        "kappa" => ("mi", "κ"),
        "lambda" => ("mi", "λ"),
        "mu" => ("mi", "μ"),
        "nu" => ("mi", "ν"),
        "xi" => ("mi", "ξ"),
        "pi" => ("mi", "π"),
        "varpi" => ("mi", "ϖ"),
        "rho" => ("mi", "ρ"),
        "varrho" => ("mi", "ϱ"),
        "sigma" => ("mi", "σ"),
        "varsigma" => ("mi", "ς"),
        "tau" => ("mi", "τ"),
        "upsilon" => ("mi", "υ"),
        "phi" => ("mi", "ϕ"),
        "varphi" => ("mi", "φ"),
        "chi" => ("mi", "χ"),
        "psi" => ("mi", "ψ"),
        "omega" => ("mi", "ω"),

        // Greek uppercase
        "Gamma" => ("mi", "Γ"),
        "Delta" => ("mi", "Δ"),
        "Theta" => ("mi", "Θ"),
        "Lambda" => ("mi", "Λ"),
        "Xi" => ("mi", "Ξ"),
        "Pi" => ("mi", "Π"),
        "Sigma" => ("mi", "Σ"),
        "Upsilon" => ("mi", "Υ"),
        "Phi" => ("mi", "Φ"),
        "Psi" => ("mi", "Ψ"),
        "Omega" => ("mi", "Ω"),

        // Big operators & named functions
        "sum" => ("mo", "∑"),
        "prod" => ("mo", "∏"),
        "coprod" => ("mo", "∐"),
        "int" => ("mo", "∫"),
        "iint" => ("mo", "∬"),
        "iiint" => ("mo", "∭"),
        "oint" => ("mo", "∮"),
        "bigcup" => ("mo", "⋃"),
        "bigcap" => ("mo", "⋂"),
        "bigoplus" => ("mo", "⨁"),
        "bigotimes" => ("mo", "⨂"),
        "lim" => ("mi", "lim"),
        "limsup" => ("mi", "lim sup"),
        "liminf" => ("mi", "lim inf"),
        "sup" => ("mi", "sup"),
        "inf" => ("mi", "inf"),
        "max" => ("mi", "max"),
        "min" => ("mi", "min"),
        "arg" => ("mi", "arg"),
        "det" => ("mi", "det"),
        "dim" => ("mi", "dim"),
        "gcd" => ("mi", "gcd"),
        "exp" => ("mi", "exp"),
        "ln" => ("mi", "ln"),
        "log" => ("mi", "log"),
        "sin" => ("mi", "sin"),
        "cos" => ("mi", "cos"),
        "tan" => ("mi", "tan"),
        "cot" => ("mi", "cot"),
        "sec" => ("mi", "sec"),
        "csc" => ("mi", "csc"),
        "arcsin" => ("mi", "arcsin"),
        "arccos" => ("mi", "arccos"),
        "arctan" => ("mi", "arctan"),
        "sinh" => ("mi", "sinh"),
        "cosh" => ("mi", "cosh"),
        "tanh" => ("mi", "tanh"),
        "Pr" => ("mi", "Pr"),
        "mod" => ("mo", "mod"),
        "bmod" => ("mo", "mod"),

        // Arithmetic & binary operators
        "pm" => ("mo", "±"),
        "mp" => ("mo", "∓"),
        "times" => ("mo", "×"),
        "div" => ("mo", "÷"),
        "cdot" => ("mo", "·"),
        "ast" => ("mo", "∗"),
        "star" => ("mo", "⋆"),
        "circ" => ("mo", "∘"),
        "bullet" => ("mo", "•"),
        "oplus" => ("mo", "⊕"),
        "ominus" => ("mo", "⊖"),
        "otimes" => ("mo", "⊗"),
        "oslash" => ("mo", "⊘"),
        "odot" => ("mo", "⊙"),

        // Relations
        "leq" | "le" => ("mo", "≤"),
        "geq" | "ge" => ("mo", "≥"),
        "neq" | "ne" => ("mo", "≠"),
        "approx" => ("mo", "≈"),
        "equiv" => ("mo", "≡"),
        "sim" => ("mo", "∼"),
        "simeq" => ("mo", "≃"),
        "cong" => ("mo", "≅"),
        "propto" => ("mo", "∝"),
        "ll" => ("mo", "≪"),
        "gg" => ("mo", "≫"),
        "perp" => ("mo", "⊥"),
        "parallel" => ("mo", "∥"),
        "mid" => ("mo", "∣"),
        "nmid" => ("mo", "∤"),

        // Set & logic
        "in" => ("mo", "∈"),
        "notin" => ("mo", "∉"),
        "ni" => ("mo", "∋"),
        "subset" => ("mo", "⊂"),
        "subseteq" => ("mo", "⊆"),
        "supset" => ("mo", "⊃"),
        "supseteq" => ("mo", "⊇"),
        "cup" => ("mo", "∪"),
        "cap" => ("mo", "∩"),
        "setminus" => ("mo", "∖"),
        "emptyset" => ("mi", "∅"),
        "varnothing" => ("mi", "∅"),
        "forall" => ("mo", "∀"),
        "exists" => ("mo", "∃"),
        "nexists" => ("mo", "∄"),
        "land" | "wedge" => ("mo", "∧"),
        "lor" | "vee" => ("mo", "∨"),
        "lnot" | "neg" => ("mo", "¬"),
        "therefore" => ("mo", "∴"),
        "because" => ("mo", "∵"),
        "top" => ("mi", "⊤"),
        "bot" => ("mi", "⊥"),

        // Arrows
        "to" | "rightarrow" => ("mo", "→"),
        "leftarrow" | "gets" => ("mo", "←"),
        "leftrightarrow" => ("mo", "↔"),
        "Rightarrow" => ("mo", "⇒"),
        "Leftarrow" => ("mo", "⇐"),
        "Leftrightarrow" => ("mo", "⇔"),
        "implies" => ("mo", "⟹"),
        "iff" => ("mo", "⟺"),
        "mapsto" => ("mo", "↦"),
        "uparrow" => ("mo", "↑"),
        "downarrow" => ("mo", "↓"),

        // Calculus, constants & punctuation
        "infty" => ("mi", "∞"),
        "partial" => ("mo", "∂"),
        "nabla" => ("mo", "∇"),
        "prime" => ("mo", "′"),
        "hbar" => ("mi", "ℏ"),
        "ell" => ("mi", "ℓ"),
        "Re" => ("mi", "ℜ"),
        "Im" => ("mi", "ℑ"),
        "aleph" => ("mi", "ℵ"),
        "cdots" => ("mo", "⋯"),
        "ldots" | "dots" => ("mo", "…"),
        "vdots" => ("mo", "⋮"),
        "ddots" => ("mo", "⋱"),
        "degree" => ("mo", "°"),
        "angle" => ("mo", "∠"),
        "triangle" => ("mo", "△"),
        "langle" => ("mo", "⟨"),
        "rangle" => ("mo", "⟩"),
        "lfloor" => ("mo", "⌊"),
        "rfloor" => ("mo", "⌋"),
        "lceil" => ("mo", "⌈"),
        "rceil" => ("mo", "⌉"),
        "{" => ("mo", "{"),
        "}" => ("mo", "}"),
        "|" => ("mo", "‖"),
        "%" => ("mo", "%"),
        "$" => ("mo", "$"),
        "&" => ("mo", "&"),
        "_" => ("mo", "_"),
        "#" => ("mo", "#"),
        "," => ("mspace", "0.167em"),
        ":" => ("mspace", "0.222em"),
        ";" => ("mspace", "0.278em"),
        "!" => ("mspace", "-0.167em"),
        "quad" => ("mspace", "1em"),
        "qquad" => ("mspace", "2em"),
        " " => ("mspace", "0.25em"),
        _ => return None,
    })
}

fn is_underover_op(cmd: &str) -> bool {
    matches!(
        cmd,
        "sum" | "prod" | "coprod" | "bigcup" | "bigcap" | "bigoplus" | "bigotimes" | "lim" | "limsup" | "liminf" | "sup" | "inf" | "max" | "min"
    )
}

fn map_blackboard_bold(s: &str) -> String {
    let mut out = String::with_capacity(s.len() * 3);
    for ch in s.chars() {
        let mapped = match ch {
            'A' => '𝔸',
            'B' => '𝔹',
            'C' => 'ℂ',
            'D' => '𝔻',
            'E' => '𝔼',
            'F' => '𝔽',
            'G' => '𝔾',
            'H' => 'ℍ',
            'I' => '𝕀',
            'J' => '𝕁',
            'K' => '𝕂',
            'L' => '𝕃',
            'M' => '𝕄',
            'N' => 'ℕ',
            'O' => '𝕆',
            'P' => 'ℙ',
            'Q' => 'ℚ',
            'R' => 'ℝ',
            'S' => '𝕊',
            'T' => '𝕋',
            'U' => '𝕌',
            'V' => '𝕍',
            'W' => '𝕎',
            'X' => '𝕏',
            'Y' => '𝕐',
            'Z' => 'ℤ',
            other => other,
        };
        out.push(mapped);
    }
    out
}

struct Parser<'a> {
    src: &'a str,
    bytes: &'a [u8],
    pos: usize,
    display_mode: bool,
}

impl<'a> Parser<'a> {
    fn new(src: &'a str, display_mode: bool) -> Self {
        Self {
            src,
            bytes: src.as_bytes(),
            pos: 0,
            display_mode,
        }
    }

    fn skip_ws(&mut self) {
        while self.pos < self.bytes.len() && self.bytes[self.pos].is_ascii_whitespace() {
            self.pos += 1;
        }
    }

    fn peek(&self) -> Option<u8> {
        self.bytes.get(self.pos).copied()
    }

    fn read_command_name(&mut self) -> &'a str {
        // Assumes self.bytes[self.pos] == b'\\'
        self.pos += 1;
        let start = self.pos;
        if self.pos >= self.bytes.len() {
            return "";
        }
        let first = self.bytes[self.pos];
        if !first.is_ascii_alphabetic() {
            let ch_len = self.src[self.pos..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
            self.pos += ch_len;
            return &self.src[start..self.pos];
        }
        while self.pos < self.bytes.len() && self.bytes[self.pos].is_ascii_alphabetic() {
            self.pos += 1;
        }
        &self.src[start..self.pos]
    }

    fn read_raw_group(&mut self) -> String {
        self.skip_ws();
        if self.peek() != Some(b'{') {
            if self.pos < self.bytes.len() {
                let ch = self.src[self.pos..].chars().next().unwrap_or(' ');
                self.pos += ch.len_utf8();
                return ch.to_string();
            }
            return String::new();
        }
        self.pos += 1; // skip '{'
        let start = self.pos;
        let mut depth = 1usize;
        while self.pos < self.bytes.len() && depth > 0 {
            match self.bytes[self.pos] {
                b'\\' if self.pos + 1 < self.bytes.len() => {
                    self.pos += 2;
                }
                b'{' => {
                    depth += 1;
                    self.pos += 1;
                }
                b'}' => {
                    depth -= 1;
                    if depth == 0 {
                        let res = self.src[start..self.pos].to_string();
                        self.pos += 1;
                        return res;
                    }
                    self.pos += 1;
                }
                _ => {
                    let ch_len = self.src[self.pos..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
                    self.pos += ch_len;
                }
            }
        }
        self.src[start..self.pos].to_string()
    }

    fn read_bracket_group(&mut self) -> Option<String> {
        self.skip_ws();
        if self.peek() != Some(b'[') {
            return None;
        }
        self.pos += 1;
        let start = self.pos;
        let mut depth = 1usize;
        while self.pos < self.bytes.len() && depth > 0 {
            match self.bytes[self.pos] {
                b'[' => {
                    depth += 1;
                    self.pos += 1;
                }
                b']' => {
                    depth -= 1;
                    if depth == 0 {
                        let res = self.src[start..self.pos].to_string();
                        self.pos += 1;
                        return Some(res);
                    }
                    self.pos += 1;
                }
                _ => {
                    let ch_len = self.src[self.pos..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
                    self.pos += ch_len;
                }
            }
        }
        Some(self.src[start..self.pos].to_string())
    }

    fn parse_sequence(&mut self, stop_at_brace: bool, stop_at_right: bool, depth: usize) -> String {
        if depth > MAX_DEPTH {
            return String::new();
        }
        let mut out = String::new();
        while self.pos < self.bytes.len() {
            self.skip_ws();
            if self.pos >= self.bytes.len() {
                break;
            }
            let b = self.bytes[self.pos];
            if stop_at_brace && b == b'}' {
                self.pos += 1;
                break;
            }
            if stop_at_right && self.src[self.pos..].starts_with("\\right") {
                break;
            }
            // Stop at environment end if nested inside \begin{...}...\end{...}
            if self.src[self.pos..].starts_with("\\end{") {
                break;
            }

            let atom = self.parse_scripted_atom(depth);
            out.push_str(&atom);
        }
        out
    }

    fn parse_scripted_atom(&mut self, depth: usize) -> String {
        let (base_html, prefer_underover) = self.parse_base_atom(depth);
        let mut sub: Option<String> = None;
        let mut sup: Option<String> = None;

        loop {
            self.skip_ws();
            match self.peek() {
                Some(b'_') if sub.is_none() => {
                    self.pos += 1;
                    sub = Some(wrap_mrow(&self.parse_base_atom(depth + 1).0));
                }
                Some(b'^') if sup.is_none() => {
                    self.pos += 1;
                    sup = Some(wrap_mrow(&self.parse_base_atom(depth + 1).0));
                }
                _ => break,
            }
        }

        let base_wrapped = wrap_mrow(&base_html);
        match (sub, sup) {
            (None, None) => base_html,
            (Some(s), None) => {
                if prefer_underover && self.display_mode {
                    format!("<munder>{}{}</munder>", base_wrapped, s)
                } else {
                    format!("<msub>{}{}</msub>", base_wrapped, s)
                }
            }
            (None, Some(p)) => {
                if prefer_underover && self.display_mode {
                    format!("<mover>{}{}</mover>", base_wrapped, p)
                } else {
                    format!("<msup>{}{}</msup>", base_wrapped, p)
                }
            }
            (Some(s), Some(p)) => {
                if prefer_underover && self.display_mode {
                    format!("<munderover>{}{}{}</munderover>", base_wrapped, s, p)
                } else {
                    format!("<msubsup>{}{}{}</msubsup>", base_wrapped, s, p)
                }
            }
        }
    }

    fn parse_base_atom(&mut self, depth: usize) -> (String, bool) {
        if depth > MAX_DEPTH {
            return (String::new(), false);
        }
        self.skip_ws();
        if self.pos >= self.bytes.len() {
            return (String::new(), false);
        }

        let b = self.bytes[self.pos];
        if b == b'{' {
            self.pos += 1;
            let inner = self.parse_sequence(true, false, depth + 1);
            return (wrap_mrow(&inner), false);
        }

        if b == b'\\' {
            let cmd = self.read_command_name();
            return match cmd {
                "frac" | "dfrac" | "tfrac" => {
                    let num = self.parse_base_atom(depth + 1).0;
                    let den = self.parse_base_atom(depth + 1).0;
                    (format!("<mfrac>{}{}</mfrac>", wrap_mrow(&num), wrap_mrow(&den)), false)
                }
                "binom" => {
                    let n = self.parse_base_atom(depth + 1).0;
                    let k = self.parse_base_atom(depth + 1).0;
                    (
                        format!(
                            "<mrow><mo>(</mo><mfrac linethickness=\"0\">{}{}</mfrac><mo>)</mo></mrow>",
                            wrap_mrow(&n),
                            wrap_mrow(&k)
                        ),
                        false,
                    )
                }
                "sqrt" => {
                    let idx_opt = self.read_bracket_group();
                    let rad = self.parse_base_atom(depth + 1).0;
                    if let Some(idx_tex) = idx_opt {
                        let idx_html = render_inner(&idx_tex, self.display_mode, depth + 1);
                        (
                            format!("<mroot>{}{}</mroot>", wrap_mrow(&rad), wrap_mrow(&idx_html)),
                            false,
                        )
                    } else {
                        (format!("<msqrt>{}</msqrt>", wrap_mrow(&rad)), false)
                    }
                }
                "hat" => {
                    let inner = self.parse_base_atom(depth + 1).0;
                    (format!("<mover>{}<mo>^</mo></mover>", wrap_mrow(&inner)), false)
                }
                "bar" | "overline" => {
                    let inner = self.parse_base_atom(depth + 1).0;
                    (format!("<mover>{}<mo>¯</mo></mover>", wrap_mrow(&inner)), false)
                }
                "underline" => {
                    let inner = self.parse_base_atom(depth + 1).0;
                    (format!("<munder>{}<mo>_</mo></munder>", wrap_mrow(&inner)), false)
                }
                "vec" => {
                    let inner = self.parse_base_atom(depth + 1).0;
                    (format!("<mover>{}<mo>→</mo></mover>", wrap_mrow(&inner)), false)
                }
                "tilde" => {
                    let inner = self.parse_base_atom(depth + 1).0;
                    (format!("<mover>{}<mo>~</mo></mover>", wrap_mrow(&inner)), false)
                }
                "dot" => {
                    let inner = self.parse_base_atom(depth + 1).0;
                    (format!("<mover>{}<mo>˙</mo></mover>", wrap_mrow(&inner)), false)
                }
                "ddot" => {
                    let inner = self.parse_base_atom(depth + 1).0;
                    (format!("<mover>{}<mo>¨</mo></mover>", wrap_mrow(&inner)), false)
                }
                "text" | "textrm" | "mbox" | "operatorname" => {
                    let raw = self.read_raw_group();
                    let mut esc = String::with_capacity(raw.len());
                    escape_html(&raw, &mut esc);
                    (format!("<mtext>{}</mtext>", esc), false)
                }
                "mathrm" => {
                    let raw = self.read_raw_group();
                    let mut esc = String::with_capacity(raw.len());
                    escape_html(&raw, &mut esc);
                    (format!("<mi mathvariant=\"normal\">{}</mi>", esc), false)
                }
                "mathbf" => {
                    let raw = self.read_raw_group();
                    let mut esc = String::with_capacity(raw.len());
                    escape_html(&raw, &mut esc);
                    (format!("<mi mathvariant=\"bold\">{}</mi>", esc), false)
                }
                "mathit" => {
                    let raw = self.read_raw_group();
                    let mut esc = String::with_capacity(raw.len());
                    escape_html(&raw, &mut esc);
                    (format!("<mi mathvariant=\"italic\">{}</mi>", esc), false)
                }
                "mathcal" => {
                    let raw = self.read_raw_group();
                    let mut esc = String::with_capacity(raw.len());
                    escape_html(&raw, &mut esc);
                    (format!("<mi mathvariant=\"script\">{}</mi>", esc), false)
                }
                "mathbb" => {
                    let raw = self.read_raw_group();
                    let bb = map_blackboard_bold(&raw);
                    let mut esc = String::with_capacity(bb.len());
                    escape_html(&bb, &mut esc);
                    (format!("<mi>{}</mi>", esc), false)
                }
                "left" => {
                    let open = self.read_delimiter();
                    let inner = self.parse_sequence(false, true, depth + 1);
                    let close = if self.src[self.pos..].starts_with("\\right") {
                        self.pos += 6;
                        self.read_delimiter()
                    } else {
                        String::new()
                    };
                    let mut res = String::from("<mrow>");
                    if !open.is_empty() && open != "." {
                        res.push_str("<mo>");
                        escape_html(&open, &mut res);
                        res.push_str("</mo>");
                    }
                    res.push_str(&inner);
                    if !close.is_empty() && close != "." {
                        res.push_str("<mo>");
                        escape_html(&close, &mut res);
                        res.push_str("</mo>");
                    }
                    res.push_str("</mrow>");
                    (res, false)
                }
                "begin" => {
                    let env = self.read_raw_group();
                    (self.parse_environment(&env, depth + 1), false)
                }
                "\\" => ("<mspace linebreak=\"newline\"/>".to_string(), false),
                other => {
                    if let Some((tag, content)) = symbol_lookup(other) {
                        let html = if tag == "mspace" {
                            format!("<mspace width=\"{}\"/>", content)
                        } else {
                            let mut esc = String::with_capacity(content.len());
                            escape_html(content, &mut esc);
                            format!("<{}>{}</{}>", tag, esc, tag)
                        };
                        (html, is_underover_op(other))
                    } else if other.is_empty() {
                        (String::new(), false)
                    } else {
                        let mut esc = String::with_capacity(other.len());
                        escape_html(other, &mut esc);
                        (format!("<mi>{}</mi>", esc), false)
                    }
                }
            };
        }

        // Number literal
        if b.is_ascii_digit() {
            let start = self.pos;
            while self.pos < self.bytes.len()
                && (self.bytes[self.pos].is_ascii_digit() || self.bytes[self.pos] == b'.')
            {
                self.pos += 1;
            }
            return (format!("<mn>{}</mn>", &self.src[start..self.pos]), false);
        }

        // Single character atom
        let ch = self.src[self.pos..].chars().next().unwrap_or(' ');
        self.pos += ch.len_utf8();
        let mut esc = String::new();
        escape_html(&ch.to_string(), &mut esc);
        if ch.is_alphabetic() {
            (format!("<mi>{}</mi>", esc), false)
        } else {
            (format!("<mo>{}</mo>", esc), false)
        }
    }

    fn read_delimiter(&mut self) -> String {
        self.skip_ws();
        if self.pos >= self.bytes.len() {
            return String::new();
        }
        if self.bytes[self.pos] == b'\\' {
            let cmd = self.read_command_name();
            if let Some((_, content)) = symbol_lookup(cmd) {
                return content.to_string();
            }
            return cmd.to_string();
        }
        let ch = self.src[self.pos..].chars().next().unwrap_or('.');
        self.pos += ch.len_utf8();
        ch.to_string()
    }

    fn parse_environment(&mut self, env: &str, depth: usize) -> String {
        let end_marker = format!("\\end{{{}}}", env);
        let body_start = self.pos;
        let (body, found_end) = if let Some(rel) = self.src[body_start..].find(&end_marker) {
            let b = &self.src[body_start..body_start + rel];
            self.pos = body_start + rel + end_marker.len();
            (b, true)
        } else {
            let b = &self.src[body_start..];
            self.pos = self.bytes.len();
            (b, false)
        };
        let _ = found_end;

        let (open_delim, close_delim) = match env {
            "pmatrix" => ("(", ")"),
            "bmatrix" => ("[", "]"),
            "Bmatrix" => ("{", "}"),
            "vmatrix" => ("|", "|"),
            "Vmatrix" => ("‖", "‖"),
            "cases" => ("{", ""),
            _ => ("", ""),
        };

        let mut table_html = String::from("<mtable>");
        for row in body.split("\\\\") {
            let trimmed_row = row.trim();
            if trimmed_row.is_empty() {
                continue;
            }
            table_html.push_str("<mtr>");
            for cell in trimmed_row.split('&') {
                let cell_html = render_inner(cell.trim(), self.display_mode, depth + 1);
                table_html.push_str("<mtd>");
                table_html.push_str(&cell_html);
                table_html.push_str("</mtd>");
            }
            table_html.push_str("</mtr>");
        }
        table_html.push_str("</mtable>");

        if open_delim.is_empty() && close_delim.is_empty() {
            table_html
        } else {
            let mut wrapped = String::from("<mrow>");
            if !open_delim.is_empty() {
                wrapped.push_str("<mo>");
                escape_html(open_delim, &mut wrapped);
                wrapped.push_str("</mo>");
            }
            wrapped.push_str(&table_html);
            if !close_delim.is_empty() {
                wrapped.push_str("<mo>");
                escape_html(close_delim, &mut wrapped);
                wrapped.push_str("</mo>");
            }
            wrapped.push_str("</mrow>");
            wrapped
        }
    }
}

fn render_inner(tex: &str, display_mode: bool, depth: usize) -> String {
    if depth > MAX_DEPTH {
        let mut esc = String::new();
        escape_html(tex, &mut esc);
        return format!("<mtext>{}</mtext>", esc);
    }
    let mut parser = Parser::new(tex, display_mode);
    parser.parse_sequence(false, false, depth)
}

/// Renders a TeX/LaTeX math expression into safe semantic MathML (`<math ...>...</math>`).
/// Strictly HTML-escapes all non-tag text to guarantee zero XSS.
pub fn render_math_html(tex: &str, display_mode: bool) -> String {
    let trimmed = tex.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let bounded = if trimmed.len() > MAX_INPUT_BYTES {
        let mut end = MAX_INPUT_BYTES;
        while end > 0 && !trimmed.is_char_boundary(end) {
            end -= 1;
        }
        &trimmed[..end]
    } else {
        trimmed
    };

    let body = render_inner(bounded, display_mode, 0);
    let display_attr = if display_mode { "block" } else { "inline" };
    let cls = if display_mode {
        "gg-math gg-math-block"
    } else {
        "gg-math gg-math-inline"
    };
    format!(
        "<math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"{}\" class=\"{}\">{}</math>",
        display_attr, cls, body
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_render_math_frac_sqrt_sum_greek() {
        let html = render_math_html(r"\sum_{i=1}^{n} \frac{\alpha_i + \sqrt{x^2 + 1}}{n}", true);
        assert!(html.starts_with("<math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"block\""));
        assert!(html.contains("<munderover>"));
        assert!(html.contains("<mfrac>"));
        assert!(html.contains("<msqrt>"));
        assert!(html.contains("α"));
        assert!(html.contains("∑"));
    }

    #[test]
    fn test_render_math_matrix_and_xss_escape() {
        let matrix = render_math_html(r"\begin{pmatrix} a & b \\ c & d \end{pmatrix}", true);
        assert!(matrix.contains("<mtable>"));
        assert!(matrix.contains("<mtr>"));
        assert!(matrix.contains("<mtd>"));

        let xss = render_math_html(r"\text{<script>alert(1)</script>} + <img src=x onerror=alert(1)>", false);
        assert!(!xss.contains("<script"));
        assert!(!xss.contains("<img"));
        assert!(xss.contains("&lt;script&gt;"));
    }

    #[test]
    fn test_render_math_ampersand_no_double_escape() {
        let direct = render_math_html(r"a \& b", false);
        assert!(direct.contains("<mo>&amp;</mo>"));
        assert!(!direct.contains("&amp;amp;"));

        let delim = render_math_html(r"\left\& x \right\&", false);
        assert!(delim.contains("<mo>&amp;</mo>"));
        assert!(!delim.contains("&amp;amp;"));
    }
}
