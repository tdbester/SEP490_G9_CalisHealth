const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, Table, TableRow, TableCell,
  TextRun, WidthType, AlignmentType, BorderStyle, HeadingLevel, Footer, PageNumber
} = require('docx');

// Dữ liệu truyền vào là danh sách các phần còn thiếu đã được rà soát theo hệ thống.
// Không bao gồm video demo và ảnh anatomy theo yêu cầu.
const raw = `
1|Push-up||description, guide, muscleGroups
2|Pull-up||description, guide, muscleGroups
3|Bodyweight Squat|bản ghi cũ #3|description, guide, muscleGroups
4|Plank||description, guide, muscleGroups
5|Dips||description, guide, muscleGroups
6|Burpee||description, guide, muscleGroups
7|Handstand|bản ghi cũ #7|description, guide, muscleGroups, duration
8|Muscle-up||muscleGroups
9|Front lever||description, guide, muscleGroups
10|Planche||description, guide, muscleGroups, duration
11|Strict pull-up|bản ghi cũ #11|description, guide, muscleGroups
12|Archer push-up|bản ghi cũ #16|muscleGroups
13|Diamond push-up|bản ghi cũ #17|muscleGroups
14|Pike Push-up|bản ghi cũ #35|muscleGroups
15|Hollow Body Hold|bản ghi cũ #36|muscleGroups
16|Jumping Lunge||muscleGroups
17|L-sit||muscleGroups
18|Pistol Squat|bản ghi cũ #39|muscleGroups
19|Knee push-up|bản ghi cũ #42|muscleGroups
20|One arm push-up||muscleGroups
21|Handstand push-up||muscleGroups
22|Tuck planche||muscleGroups
23|Australian row||muscleGroups
24|Negative pull-up||muscleGroups
25|Archer pull-up|bản ghi cũ #48|muscleGroups
26|One arm pull-up||muscleGroups
27|Tuck front lever||muscleGroups
28|V-sit||muscleGroups
29|Assisted squat||muscleGroups
30|Shrimp squat|bản ghi cũ #53|muscleGroups
31|Standard Push-up|bản ghi cũ #101|muscleGroups
32|Decline Push-up|bản ghi cũ #103|muscleGroups
33|Wide Grip Push-up||muscleGroups
34|Incline Push-up|bản ghi cũ #106|muscleGroups
35|Chin-up||muscleGroups
36|Bulgarian Split Squat|bản ghi cũ #111|muscleGroups
37|Walking Lunges||muscleGroups
38|Hanging Knee Raise|bản ghi cũ #114|muscleGroups
39|Parallel Bar Dips||muscleGroups
40|Bench Dips||muscleGroups
41|Wall handstand hold||muscleGroups
42|Explosive pull-up||muscleGroups
43|Straight bar dip||muscleGroups
44|Advanced tuck front lever||muscleGroups
45|Dead Hang|bản ghi cũ #207|muscleGroups
46|L-sit Pull-up||muscleGroups, defaultReps
47|Knee Tucks||muscleGroups
48|Lying Leg Raises||muscleGroups
49|Hanging Leg Raises||muscleGroups
50|Dragon Flag|bản ghi cũ #214|muscleGroups, defaultReps
51|Archer Squat||muscleGroups, defaultReps
52|Pseudo Planche Push-up||muscleGroups
53|Ring Row||muscleGroups
55|Towel Row||description
56|Table Row||description
`;

const rows = raw.trim().split('\n').map(line => {
  const [stt, exercise, note, missingRaw] = line.split('|');
  const fields = missingRaw.split(',').map(s => s.trim()).filter(Boolean);
  return { stt: Number(stt), exercise, note, fields };
});

const viLabels = {
  description: 'description (mô tả) → instructions',
  guide: 'guide (hướng dẫn) → executionSteps',
  muscleGroups: 'muscleGroups (nhóm cơ)',
  duration: 'duration (thời lượng)',
  defaultReps: 'defaultReps (số rep mặc định)'
};

const border = { style: BorderStyle.SINGLE, size: 4, color: 'B8C2CC' };
const borders = { top: border, bottom: border, left: border, right: border };
const cellMargins = { top: 100, bottom: 100, left: 120, right: 120 };
const headerFill = '1F4E79';
const altFill = 'F2F6FA';

function cell(text, options = {}) {
  return new TableCell({
    borders,
    margins: cellMargins,
    width: options.width ? { size: options.width, type: WidthType.DXA } : undefined,
    shading: options.fill ? { fill: options.fill } : undefined,
    verticalAlign: 'center',
    children: [new Paragraph({
      alignment: options.align || AlignmentType.LEFT,
      spacing: { before: 0, after: 0 },
      children: [new TextRun({
        text: String(text),
        bold: !!options.bold,
        color: options.color || '1F2937',
        size: 20
      })]
    })]
  });
}

const tableRows = [new TableRow({
  tableHeader: true,
  children: [
    cell('STT', { width: 700, bold: true, color: 'FFFFFF', fill: headerFill, align: AlignmentType.CENTER }),
    cell('Tên bài tập', { width: 2700, bold: true, color: 'FFFFFF', fill: headerFill }),
    cell('Ghi chú bản ghi', { width: 1800, bold: true, color: 'FFFFFF', fill: headerFill }),
    cell('Phần còn thiếu cần bổ sung', { width: 3600, bold: true, color: 'FFFFFF', fill: headerFill }),
    cell('Field tương ứng trong hệ thống', { width: 3800, bold: true, color: 'FFFFFF', fill: headerFill })
  ]
})];

rows.forEach((r, index) => {
  const fill = index % 2 === 1 ? altFill : undefined;
  tableRows.push(new TableRow({
    children: [
      cell(r.stt, { width: 700, fill, align: AlignmentType.CENTER }),
      cell(r.exercise, { width: 2700, fill, bold: true }),
      cell(r.note || '—', { width: 1800, fill }),
      cell(r.fields.join(', '), { width: 3600, fill }),
      cell(r.fields.map(f => viLabels[f] || f).join('; '), { width: 3800, fill })
    ]
  }));
});

const doc = new Document({
  creator: 'CalisHealth',
  title: 'Rà soát dữ liệu bài tập - các phần còn thiếu',
  description: 'Danh sách các field còn thiếu, không bao gồm video demo và ảnh anatomy.',
  styles: {
    default: {
      document: { run: { font: 'Arial', size: 20 } }
    }
  },
  sections: [{
    properties: { page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } } },
    children: [
      new Paragraph({
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: 'RÀ SOÁT DỮ LIỆU BÀI TẬP', bold: true, size: 32, color: '1F4E79' })]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [new TextRun({ text: 'Các phần còn thiếu (không bao gồm video demo và ảnh anatomy)', size: 22, color: '4B5563' })]
      }),
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({ text: 'Phạm vi: ', bold: true }),
          new TextRun('54 bài tập theo danh sách đã cung cấp (STT 1-53, 55-56).')
        ]
      }),
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({ text: 'Quy ánh field hệ thống: ', bold: true }),
          new TextRun('description = instructions; guide = executionSteps; muscleGroups = quan hệ exercise_muscle_groups với muscle_groups; duration/defaultReps = cột trên bảng exercises.')
        ]
      }),
      new Paragraph({
        spacing: { after: 240 },
        children: [
          new TextRun({ text: 'Loại trừ: ', bold: true }),
          new TextRun('video demo (video_url) và ảnh anatomy (anatomy_image_url) theo yêu cầu.')
        ]
      }),
      new Table({ width: { size: 12600, type: WidthType.DXA }, columnWidths: [700, 2700, 1800, 3600, 3800], rows: tableRows }),
      new Paragraph({
        spacing: { before: 300 },
        children: [
          new TextRun({ text: 'Ghi chú: ', bold: true }),
          new TextRun('"bản ghi cũ #N" được giữ nguyên từ danh sách đầu vào để tiện đối chiếu khi tìm bản ghi trong DB/seed. Cột "Field tương ứng trong hệ thống" giúp content manager biết cần sửa trường nào.')
        ]
      })
    ]
  }],
  footers: {
    default: new Footer({
      children: [new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: 'CalisHealth - Trang ', size: 18, color: '6B7280' }),
          new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '6B7280' })
        ]
      })]
    })
  }
});

const outPath = path.resolve(process.argv[2] || 'exercise-missing-fields.docx');
Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync(outPath, buffer);
  console.log(outPath);
});
