// Bahasa antarmuka. Kunci = teks asli (Indonesia), nilai = terjemahan Inggris.
// Nama matkul, dosen, dan prodi adalah nama resmi, jadi tidak diterjemahkan.
const EN={
 "Layar penuh": "Full screen",
 "Keluar layar penuh": "Exit full screen",
 "Mode terang": "Light mode",
 "Mode gelap": "Dark mode",
 "Pengaturan oleh pengawas ujian": "Proctor settings",
 "· siap dipakai offline": "· ready for offline use",
 "Mata kuliah": "Course",
 "Ketik nama atau kode, mis. MT2103 (semua prodi bisa dicari)": "Type a name or code, e.g. MT2103 (all programs searchable)",
 "Program studi / KK": "Study program",
 "Semua (semua fakultas)": "All (every faculty)",
 "Matkul lintas fakultas (minor)": "Cross-faculty courses (minor)",
 "Lainnya": "Other",
 "Dosen pengampu": "Lecturer",
 "+ Tambah dosen": "+ Add lecturer",
 "Hapus": "Remove",
 "Ketik nama dosen (semua prodi bisa dicari)": "Type a lecturer's name (all programs searchable)",
 "Nama dosen pengampu": "Lecturer name",
 "Tulisan di layar timer": "Text on the timer screen",
 "Quotes lucu (berganti tiap menit)": "Funny quotes",
 "Tulisan sendiri": "Custom text",
 "Tidak ditampilkan": "Hidden",
 "Isi tulisan": "Your text",
 "Mis. Dilarang membuka ponsel selama ujian": "E.g. Phones are not allowed during the exam",
 "Ruang (opsional)": "Room (optional)",
 "Mis. 9009": "E.g. 9009",
 "Sifat ujian": "Exam type",
 "Tutup buku": "Closed book",
 "Buka buku": "Open book",
 "Buka 1 lembar catatan": "One sheet of notes allowed",
 "Tutup buku, boleh kalkulator": "Closed book, calculator allowed",
 "Durasi (menit)": "Duration (minutes)",
 "Jam mulai": "Start time",
 "Jam selesai": "End time",
 "Mulai dari jam sekarang": "Use current time",
 "Jadwalkan sesuai jam mulai": "Schedule at start time",
 "Mulai sekarang": "Start now",
 "Jam sekarang": "Current time",
 "Durasi": "Duration",
 "Suara alarm belum aktif. Ketuk layar sekali.": "Alarm sound is not active yet. Tap the screen once.",
 "Jeda": "Pause",
 "Lanjutkan": "Resume",
 "Matikan alarm": "Stop alarm",
 "Pengumuman": "Announcement",
 "Klik lagi untuk reset": "Click again to reset",
 "Perkecil tulisan": "Smaller text",
 "Perbesar tulisan": "Larger text",
 "Ubah pengaturan": "Edit settings",
 "Ujian": "Exam",
 "Waktu": "Time",
 "Tampilan": "Display",
 "Pengaturan": "Settings",
 "−5 menit": "−5 min",
 "+5 menit": "+5 min",
 "Pengumuman di layar timer": "Announcement on the timer screen",
 "Mis. Soal no. 3: E = 200 GPa": "E.g. Question 3: E = 200 GPa",
 "Batal": "Cancel",
 "Hapus pengumuman": "Clear announcement",
 "Tampilkan": "Show",
 "Ketuk dua kali atau tekan Esc untuk keluar layar penuh": "Double-tap or press Esc to exit full screen",
 "Persentase waktu ujian": "Percentage of exam time",
 "Siap · tekan Start untuk memulai": "Ready · press Start now to begin",
 "Ujian berlangsung · sisa waktu": "Exam in progress · time left",
 "Bersiap. Ujian dimulai dalam": "Get ready. The exam starts in",
 "Ujian dimulai. Silakan kerjakan.": "The exam has started. You may begin.",
 "Waktu habis. Harap letakkan alat tulis.": "Time is up. Please put your pens down.",
 "Sisa waktu 5 menit terakhir": "Final 5 minutes",
 "Sisa waktu kurang dari 15 menit": "Less than 15 minutes left",
 "Ujian dijeda": "Exam paused",
 "Tidak ada yang cocok. Nama yang diketik tetap bisa dipakai.": "No match. You can still use the name you typed.",
 "Umum": "General",
 "TPB · umum": "First year · general",
 "Lintas fakultas": "Cross-faculty"
};
const QUOTES_EN=[
 "Read the question twice, panic only once.",
 "Your name and ID are correct. Great start.",
 "The ceiling has no answers.",
 "Don't forget the units.",
 "Check your calculator: degrees or radians?",
 "A blank answer earns no pity points.",
 "Start with the one you know.",
 "Stuck? Move on and come back.",
 "Breathe. Oxygen needs no credits.",
 "Your eraser is working overtime.",
 "Show your steps, they may earn marks.",
 "A graph without labels is abstract art.",
 "The clock has no pause button for daydreams.",
 "Stay calm and be ductile, not brittle.",
 "Your patience is under tensile testing.",
 "Fatigue is real, especially at question five.",
 "Entropy on your answer sheet is rising.",
 "Activation energy to start writing is high.",
 "Dislocations move, and so should your pen.",
 "Don't quench yourself, avoid the stress.",
 "Eyes on your own paper.",
 "Honesty never needs a remedial.",
 "Sit up, the chair is not a bed.",
 "Lunch is waiting at the finish line.",
 "One exam does not define your whole life.",
 "You made it to the room. That counts.",
 "Review your answers if time allows.",
 "Did you check the back page?",
 "Neat handwriting is a gift to the grader.",
 "Almost there. Keep going."
];
let lang=(()=>{try{return localStorage.getItem("examinathor-lang")==="en"?"en":"id"}catch(e){return"id"}})();
const tr=s=>lang==="en"&&EN[s]||s;

// terjemahkan teks tetap di halaman; teks asli disimpan supaya bisa dikembalikan
const originals=new Map();
function translate(node,key,get,set){
  let m=originals.get(node);
  if(!m)originals.set(node,m={});
  if(!(key in m)){if(!EN[get().trim()]&&!get().startsWith("Semua ("))return;m[key]=get()}
  const src=m[key],t=src.trim();
  set(src.replace(t,()=>lang==="en"&&t.startsWith("Semua (F")||lang==="en"&&/^Semua \(S/.test(t)&&t!=="Semua (semua fakultas)"?t.replace("Semua","All"):tr(t)));
}
function translatePage(){
  document.documentElement.lang=lang;
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n;(n=walk.nextNode());)
    if(!n.parentElement.closest("script,#view .stats b,#vMk,#vDs,#vDt,#quote,#status,#left,#pct,#ticks,#dd"))
      translate(n,"text",()=>n.data,v=>{n.data=v});
  for(const el of document.querySelectorAll("[placeholder],[aria-label],optgroup[label]"))
    for(const a of ["placeholder","aria-label","label"])
      if(el.hasAttribute(a))translate(el,a,()=>el.getAttribute(a),v=>el.setAttribute(a,v));
}
