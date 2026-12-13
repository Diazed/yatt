use serde_json::{json, Value};

fn append_adf_text(node: &Value, out: &mut String) {
    let node_type = node.get("type").and_then(|v| v.as_str()).unwrap_or("");
    match node_type {
        "text" => {
            if let Some(t) = node.get("text").and_then(|v| v.as_str()) {
                out.push_str(t);
            }
        }
        "hardBreak" => out.push('\n'),
        "mention" => {
            if let Some(attrs) = node
                .get("attrs")
                .and_then(|v| v.get("text"))
                .and_then(|v| v.as_str())
            {
                out.push_str(attrs);
            }
        }
        "taskItem" => {
            let state = node
                .get("attrs")
                .and_then(|a| a.get("state"))
                .and_then(|s| s.as_str())
                .unwrap_or("TODO");
            out.push_str(if state.eq_ignore_ascii_case("DONE") {
                "- [x] "
            } else {
                "- [ ] "
            });
            if let Some(children) = node.get("content").and_then(|v| v.as_array()) {
                for child in children {
                    append_adf_text(child, out);
                }
            }
            out.push('\n');
        }
        _ => {
            if let Some(children) = node.get("content").and_then(|v| v.as_array()) {
                for child in children {
                    append_adf_text(child, out);
                }
            }
            if matches!(
                node_type,
                "paragraph" | "heading" | "listItem" | "blockquote" | "codeBlock"
            ) && !out.ends_with('\n')
            {
                out.push('\n');
            }
        }
    }
}

pub fn extract_jira_description(raw: Option<&Value>) -> Option<String> {
    let val = raw?;
    if let Some(s) = val.as_str() {
        let trimmed = s.trim();
        return if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        };
    }
    if val.is_object() {
        let mut buf = String::new();
        append_adf_text(val, &mut buf);
        let trimmed = buf.trim();
        return if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        };
    }
    None
}

pub(super) fn map_jira_priority(name: Option<&str>) -> Option<String> {
    let lower = name?.trim().to_ascii_lowercase();
    match lower.as_str() {
        "lowest" | "low" | "trivial" | "minor" => Some("low".to_string()),
        "medium" | "normal" => Some("medium".to_string()),
        "high" | "major" => Some("high".to_string()),
        "highest" | "critical" | "blocker" => Some("urgent".to_string()),
        _ => None,
    }
}

pub(super) fn single_paragraph_adf(text: &str) -> Value {
    json!({
        "type": "doc",
        "version": 1,
        "content": [{
            "type": "paragraph",
            "content": [{ "type": "text", "text": text }]
        }]
    })
}
