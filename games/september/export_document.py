"""Export the authored Markdown bank as an editable Word document."""
from pathlib import Path
import re
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

HERE = Path(__file__).resolve().parent


def add_runs(paragraph, text):
    for index, chunk in enumerate(re.split(r'\*\*(.*?)\*\*', text)):
        run = paragraph.add_run(chunk)
        run.bold = bool(index % 2)


def main():
    document = Document()
    section = document.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = section.bottom_margin = Cm(1.8)
    section.left_margin = section.right_margin = Cm(2)
    normal = document.styles['Normal']
    normal.font.name = 'Calibri'
    normal.font.size = Pt(11)
    normal.paragraph_format.space_after = Pt(5)
    normal.paragraph_format.line_spacing = 1.08
    for name in ['Title', 'Heading 1', 'Heading 2']:
        document.styles[name].font.name = 'Calibri'
        document.styles[name].font.color.rgb = RGBColor.from_string('304C51')
    footer = section.footer.paragraphs[0]
    footer.alignment = 2
    footer.add_run('Право на баллы · ')
    field = OxmlElement('w:fldSimple')
    field.set(qn('w:instr'), 'PAGE')
    footer._p.append(field)
    source_lines = (HERE / '100-ситуаций.md').read_text(encoding='utf-8').splitlines()
    for line in source_lines:
        if not line or line == '---':
            continue
        if line.startswith('# '):
            document.add_heading(line[2:], 0)
        elif line.startswith('## '):
            paragraph = document.add_heading(line[3:], 1)
            paragraph.paragraph_format.space_before = Pt(14)
        else:
            is_portfolio_item = line.startswith('- ') and not re.match(r'^- \*\*[АБВ]\. ', line)
            paragraph = document.add_paragraph(style='List Bullet' if is_portfolio_item else None)
            if is_portfolio_item:
                text = line[2:]
                stop = re.search(r'[,.;]', text)
                end = stop.start() if stop else len(text)
                paragraph.add_run(text[:end]).bold = True
                paragraph.add_run(text[end:])
            else:
                add_runs(paragraph, line[2:] if line.startswith('- ') else line)
            if line.startswith('- '):
                paragraph.paragraph_format.left_indent = Cm(.35)
            # Keep status headings with their lists; keep the last portfolio
            # item with the rule, then the rule with the first choice.
            is_choice = bool(re.match(r'^- \*\*[АБВ]\. ', line))
            is_case_field = bool(re.match(r'^\*\*(?:Пол|Программа|Вступительный экзамен|Портфолио|Правило|Комиссия|☐ Не учтено|☑ Уже начислены баллы):', line))
            paragraph.paragraph_format.keep_with_next = is_case_field or (line.startswith('- ') and not is_choice)
            paragraph.paragraph_format.widow_control = True
    document.core_properties.title = 'Сентябрь · Право на баллы · 100 ситуаций'
    document.core_properties.subject = 'Авторский банк дел с тремя исходами апелляции'
    target = HERE / 'Сентябрь — 100 ситуаций.docx'
    document.save(target)
    reopened = Document(target)
    text = '\n'.join(p.text for p in reopened.paragraphs)
    assert len(re.findall(r'^\d{2,3}\. ', text, re.M)) == 100
    assert text.count('→ +2.') == text.count('→ 0.') == text.count('→ −2.') == 100
    expected = []
    for line in source_lines:
        if not line or line == '---':
            continue
        plain = re.sub(r'^(?:#{1,2} |- )', '', line).replace('**', '')
        expected.append(plain)
    assert [p.text for p in reopened.paragraphs] == expected, 'Word text differs from Markdown'
    print(f'Created and verified: {target.name}')


if __name__ == '__main__':
    main()
