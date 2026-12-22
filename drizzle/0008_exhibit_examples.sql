UPDATE quiz SET questions=json_insert(questions,
  '$[#]',json('{"mission":0,"type":"choice","prompt":"풍동에서 모형 주변에 가느다란 연기를 흘리는 이유는 무엇일까요?","options":["모형의 무게를 늘리려고","공기가 흐르는 경로를 보려고","바람을 멈추려고"],"key":1}'),
  '$[#]',json('{"mission":0,"type":"short","prompt":"공기가 물체의 움직임을 방해하는 힘을 공기 저항 또는 무엇이라고 할까요? (두 글자)","keys":["항력"]}'),
  '$[#]',json('{"mission":1,"type":"choice","prompt":"테슬라 코일에서 번개처럼 빛나는 현상은 무엇일까요?","options":["공기 중의 전기 방전","물의 응결","빛의 반사"],"key":0}'),
  '$[#]',json('{"mission":1,"type":"short","prompt":"전압의 단위인 V를 한글로 쓰면 무엇일까요?","keys":["볼트"]}'),
  '$[#]',json('{"mission":2,"type":"choice","prompt":"전원을 꺼도 사진과 문서가 남아 있는 장치는 무엇일까요?","options":["냉각 팬","RAM","SSD"],"key":2}'),
  '$[#]',json('{"mission":2,"type":"short","prompt":"명령을 해석하고 연산을 수행하는 중앙 처리 장치를 영문 세 글자로 쓰세요.","keys":["CPU","cpu"]}'),
  '$[#]',json('{"mission":3,"type":"choice","prompt":"온디바이스 AI가 캐릭터의 반응을 만들 때 AI 모델은 주로 어디에서 실행될까요?","options":["외부 서버","사용 중인 기기 내부","무선 공유기"],"key":1}'),
  '$[#]',json('{"mission":3,"type":"short","prompt":"인공지능을 뜻하는 영문 약자 두 글자는 무엇일까요?","keys":["AI","ai"]}'),
  '$[#]',json('{"mission":4,"type":"choice","prompt":"쿼드콥터가 제자리에서 일정한 높이를 유지할 때 위쪽 추력은 중력과 어떤 관계일까요?","options":["중력보다 작다","중력보다 크다","중력과 크기가 같다"],"key":2}'),
  '$[#]',json('{"mission":4,"type":"short","prompt":"쿼드콥터의 회전 날개(로터)는 모두 몇 개일까요? 숫자로 입력하세요.","keys":["4","4개","네 개","네개"]}')),
 revision=revision+1, modified=max(modified+1,unixepoch()*1000), editor='전시 예시 등록'
WHERE id=1 AND json_array_length(questions)<=30
AND NOT EXISTS (SELECT 1 FROM json_each(questions) WHERE json_extract(value,'$.mission') IS NOT NULL)
AND json_extract(missions,'$[0].title')='풍동 실험' AND json_extract(missions,'$[0].required')=1
AND json_extract(missions,'$[1].title')='테슬라 코일' AND json_extract(missions,'$[1].required')=1
AND json_extract(missions,'$[2].title')='노트북 구조' AND json_extract(missions,'$[2].required')=1
AND json_extract(missions,'$[3].title')='온디바이스 AI 버추얼 캐릭터' AND json_extract(missions,'$[3].required')=1
AND json_extract(missions,'$[4].title')='무인기' AND json_extract(missions,'$[4].required')=1;
