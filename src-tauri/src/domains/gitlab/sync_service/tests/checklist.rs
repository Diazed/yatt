use super::super::parse_markdown_checklist;

#[test]
fn parses_markdown_checklists_accurately() {
    let md = "\
## Beschreibung
Normaler Text
- [ ] Offener Punkt 1
- [x] Erledigter Punkt 2
  - [X] Eingezogener erledigter Punkt
\t* [ ] Sternchen-Punkt mit Tab
- [ ] 
- [x](https://not-a-checkbox.example.com)
- Kein Checkbox-Punkt
```markdown
- [ ] Punkt im Codeblock ignorieren
```
";

    let items = parse_markdown_checklist(md);
    assert_eq!(
        items,
        vec![
            ("Offener Punkt 1".to_string(), false),
            ("Erledigter Punkt 2".to_string(), true),
            ("Eingezogener erledigter Punkt".to_string(), true),
            ("Sternchen-Punkt mit Tab".to_string(), false),
        ]
    );
}
