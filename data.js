// 모리버스 세계관의 처음 상태.
// 메뉴(pages) 아래에 소제목(sections)이 있고, 소제목 아래에 항목(items)이 있습니다.
// mark: true 는 "엘레이마에 속함" 표시로, 화면에서 자주색으로 보입니다.
window.MORIVERSE_SEED = {
  meta: {
    title: "모리버스",
    latin: "Moriverse",
    tagline:
      "케논에서 에체티드를 구출하고 열리지 않는 문을 열어 상위의 격의 힘을 빌려 엘레이마의 순환인 재앙과 포식을 근원적으로 중단하는 것",
    gate: "지금, 문은 열리지 않는다",
    heroImage: "",
    // 첫 화면의 구조도. 위에서 아래로 격이 낮아집니다.
    // flow 는 아래 단계와의 관계, link 는 누르면 이동할 곳("메뉴id/소제목id")입니다.
    structureTitle: "세계의 구조",
    structureLead: "위로 갈수록 격이 높다. 이름을 누르면 해당 설명으로 이동한다",
    structure: [
      {
        title: "미관측 영역", sub: "케논의 밖. 더 상위의 격이 존재하는 영역이며 정체는 밝혀지지 않았다",
        flow: "문, 지금은 열리지 않는다", link: "world/kenon", mark: false, dashed: true, nodes: []
      },
      {
        title: "케논", sub: "모든 차원보다 높은 격의 비차원적 공간. 이곳의 문제는 모든 차원에 파급된다",
        flow: "관측, 관리, 간섭", link: "world/kenon", mark: false, dashed: false,
        nodes: [
          { title: "관측소", sub: "네 관측자가 시간, 공간, 생명과 죽음, 운명과 규칙을 관리한다", link: "world/observers", mark: false },
          { title: "이름 붙일 수 없는 자들", sub: "엘레이마. 차원을 포식하는 이형의 존재들", link: "dimension/predation", mark: true },
          { title: "아타락시아의 태허", sub: "쌍둥이 문지기가 케논 밖으로 향하는 문을 지킨다", link: "cast/gatekeepers", mark: false }
        ]
      },
      {
        title: "복수의 차원", sub: "여러 차원으로 이루어진 하나의 집합체. 차원 하나하나가 모드세파다",
        flow: "각 차원에서 반복되는 대립", link: "dimension/modsepha", mark: false, dashed: false,
        nodes: [
          { title: "상위격 차원", sub: "낮은 차원을 관측하고 간섭하기 쉽다", link: "dimension/rank", mark: false },
          { title: "중위격 차원", sub: "", link: "dimension/rank", mark: false },
          { title: "하위격 차원", sub: "높은 차원을 관측하거나 간섭하는 것은 일반적으로 불가능하다", link: "dimension/rank", mark: false }
        ]
      },
      {
        title: "대립과 생존", sub: "에체티드의 혼을 지닌 존재가 재앙을 일으키고 세 관측자의 혼을 지닌 존재들이 막아선다",
        flow: "", link: "dimension/conflict", mark: false, dashed: false,
        nodes: [
          { title: "저지 성공", sub: "차원이 존속한다. 모드세파의 의지가 유지된다", link: "dimension/conflict", mark: false },
          { title: "저지 실패", sub: "엘레이마가 차원을 포식한다. 차원과 내부의 모든 영혼이 영구히 소실된다", link: "dimension/predation", mark: true }
        ]
      }
    ]
  },
  pages: [
    {
      id: "world",
      kind: "doc",
      title: "세계",
      lead: "모든 차원의 위에 놓인 영역 케논과, 그곳에서 벌어진 일",
      sections: [
        {
          id: "kenon", layout: "list", tone: "light",
          title: "케논", sub: "Kenon",
          lead: "차원 밖, 모든 차원보다 높은 격의 비차원적 공간",
          body:
            "케논은 모든 차원의 상위에 놓인 근원적 영역이다. 이곳의 거주자들은 모든 차원에 영향을 미치는 근원적 존재지만 신은 아니다. 케논에서 생긴 문제는 모든 차원, 곧 모드세파에 파급된다.\n\n케논의 밖에는 미관측 영역이 있고 그곳으로 향하는 문은 지금 열리지 않는다.",
          items: [
            { title: "미관측 영역", sub: "케논의 밖", body: "더 상위의 격이 존재하는 영역. 정체는 밝혀지지 않았다.", mark: false },
            { title: "문", sub: "현재 개문 불가", body: "페라스와 아페이론이 상위의 격의 힘을 빌리기 위해 개문을 시도했으나 실패했다. 지금은 때를 기다리는 중이다.", mark: false },
            { title: "아타락시아의 태허", sub: "케논 밖으로 향하는 문과 경계", body: "관측소의 존재는 문지기의 동의가 있어야 진입할 수 있다. 엘레이마는 접근하는 즉시 재가 되어 소멸한다.", mark: false }
          ]
        },
        {
          id: "factions", layout: "cards", tone: "light",
          title: "세 파벌", sub: "",
          lead: "케논의 거주자는 세 갈래로 나뉜다",
          body: "",
          items: [
            { title: "관측소", sub: "관리자들", body: "모든 차원의 시간, 공간, 생명과 죽음, 운명과 규칙을 관리한다", mark: false },
            { title: "이름 붙일 수 없는 자들", sub: "무명, 엘레이마", body: "불순물, 불행, 뒤틀린 것들, 되다만 것들이라 불리는 이형의 존재들", mark: true },
            { title: "아타락시아의 태허", sub: "문의 영역", body: "케논 밖으로 향하는 문을 관리하는 영역. 쌍둥이 문지기 페라스와 아페이론이 관리하고 감독한다.", mark: false }
          ]
        },
        {
          id: "observers", layout: "list", tone: "light",
          title: "네 관측자", sub: "",
          lead: "모든 차원의 근원이 되는 혼의 주인",
          body: "",
          items: [
            { title: "에체티드", sub: "타임키퍼, 시간의 관측자", body: "현재는 엘레이마의 의지인 인게휘그드의 부속이 되어 자아를 대부분 상실했다", mark: true },
            { title: "에아르드", sub: "코스모스타, 공간의 관측자", body: "", mark: false },
            { title: "위르드", sub: "생명과 죽음의 관측자", body: "존속한 차원의 영혼은 위르드의 질서에 편입된다", mark: false },
            { title: "엔데비르드네스", sub: "운명과 규칙의 관측자", body: "", mark: false }
          ]
        },
        {
          id: "spire", layout: "sequence", tone: "light",
          title: "임브뤼네의 첨탑 사건", sub: "",
          lead: "케논의 근원적 문제가 시작된 사건의 연표",
          body: "",
          items: [
            { title: "맹약", sub: "", body: "페라스, 아페이론과 에체티드가 맹약을 맺는다", mark: false },
            { title: "첨탑 건설", sub: "", body: "임브뤼네의 첨탑이 세워진다. 엘레이마를 억제하는 시설이며 에체티드가 관리한다.", mark: false },
            { title: "세 관측자의 오만", sub: "", body: "에아르드, 위르드, 엔데비르드네스가 첨탑의 문을 연다", mark: false },
            { title: "에체티드의 침식과 뒤틀림", sub: "", body: "에체티드가 엘레이마의 부속, '엘레이마의 작은 왕'이 되어 자아를 대부분 잃는다", mark: true },
            { title: "구출 시도", sub: "", body: "관측자들이 에체티드를 회복시키려 한다", mark: false },
            { title: "구출 실패", sub: "", body: "근원적 문제는 해결되지 않은 채 남았다", mark: true }
          ]
        }
      ]
    },
    {
      id: "dimension",
      kind: "doc",
      title: "차원",
      lead: "스스로 깨어나고 스스로 잊히는 차원, 그리고 그것을 먹는 것",
      sections: [
        {
          id: "modsepha", layout: "sequence", tone: "light",
          title: "모드세파", sub: "Modsepha",
          lead: "각 차원은 케논과 상관없이, 스스로 존재함을 깨우칠 때 생성되고 스스로 존재함을 잊을 때 소멸한다",
          body:
            "모드세파는 각 차원 그 자체를 의미하는 존재다. 차원이 지닌 의지와 정체성, 구조, 세계의 모든 요소를 포괄한다. 모드세파의 격이 곧 그 차원의 격이며 엘레이마가 가장 선호하는 먹이이기도 하다.",
          items: [
            { title: "무(無)", sub: "", body: "존재하지 않음", mark: false },
            { title: "생성", sub: "", body: "스스로 존재함을 깨우친다", mark: false },
            { title: "유지", sub: "", body: "의지를 지닌 차원, 모드세파로서 존재한다", mark: false },
            { title: "소멸", sub: "", body: "스스로 존재함을 잊는다. 의지를 상실한다.", mark: false }
          ]
        },
        {
          id: "rank", layout: "list", tone: "light",
          title: "차원의 격", sub: "",
          lead: "세 요소의 강도와 안정성에 따라 그 차원의 격이 결정된다",
          body:
            "복수의 차원은 여러 차원으로 이루어진 하나의 집합체이며 관측소가 이를 관측하고 관리하고 간섭한다.\n\n격이 높은 차원은 낮은 차원을 관측하거나 간섭하기 쉽다. 격이 낮은 차원이 높은 차원을 관측하거나 간섭하는 것은 일반적으로 불가능하다. 예외적으로 하위 차원의 천재가 상위 차원에 접촉하기도 한다.",
          items: [
            { title: "세계의 의지", sub: "", body: "차원 전체를 관통하는 근원적 의지", mark: false },
            { title: "차원의 의지", sub: "", body: "해당 차원이 지닌 고유한 의지", mark: false },
            { title: "모드세파의 격", sub: "", body: "차원 자체, 곧 모드세파가 드러내는 격", mark: false },
            { title: "상위격 차원", sub: "", body: "격이 높은 차원", mark: false },
            { title: "중위격 차원", sub: "", body: "", mark: false },
            { title: "하위격 차원", sub: "", body: "격이 낮은 차원", mark: false }
          ]
        },
        {
          id: "predation", layout: "sequence", tone: "dark",
          title: "엘레이마의 간섭과 포식", sub: "",
          lead: "엘레이마의 간섭은 차원에 비극을 낳고 의지를 잃은 차원은 통째로 포식된다",
          body:
            "포식된 차원은 완전히 소실된다. 차원 안의 모든 영혼은 위르드의 질서에 편입되지 못하고 함께 소멸한다. 소멸한 차원과 그 안의 영혼은 되찾을 수 없다.",
          items: [
            { title: "간섭", sub: "", body: "엘레이마가 모드세파에 직접 개입한다", mark: false },
            { title: "비극의 발생", sub: "", body: "자연재해를 포함한 재앙, 재해, 사건, 사고 등 다양한 형태의 비극이 일어난다", mark: false },
            { title: "의지의 붕괴", sub: "", body: "모드세파가 의지를 상실한다", mark: false },
            { title: "포식", sub: "", body: "차원이 엘레이마에게 흡수되어 소멸한다", mark: true }
          ]
        },
        {
          id: "conflict", layout: "cards", tone: "light",
          title: "대립과 생존", sub: "",
          lead: "각 차원에서 같은 대립이 반복된다",
          body: "",
          items: [
            { title: "에체티드의 혼을 지닌 존재", sub: "재앙을 일으키는 쪽", body: "차원에 자연재해, 재해, 사건, 사고 같은 재앙을 일으킨다", mark: true },
            { title: "세 관측자의 혼을 지닌 존재들", sub: "막아서는 쪽", body: "재앙의 확산과 엘레이마의 포식을 저지한다", mark: false },
            { title: "저지 성공", sub: "차원의 존속", body: "모드세파의 의지가 유지된다", mark: false },
            { title: "저지 실패", sub: "엘레이마의 차원 포식", body: "차원과 내부의 모든 영혼이 영구히 소실된다", mark: true }
          ]
        }
      ]
    },
    {
      id: "cast",
      kind: "cast",
      title: "인물",
      lead: "케논의 문지기와 관측자, 그리고 엘레이마의 의지",
      sections: [
        {
          id: "gatekeepers", title: "문지기",
          items: [
            {
              title: "페라스", sub: "Peras", epithet: "쌍둥이 문지기", affiliation: "아타락시아의 태허", quote: "",
              body: "아페이론과 함께 케논 밖으로 향하는 문을 관리하고 감독한다. 상위의 격의 힘을 빌리기 위해 개문을 시도했으나 실패했고 때를 기다리고 있다.",
              facts: [{ k: "이름의 뜻", v: "경계, 한계" }], image: "", mark: false
            },
            {
              title: "아페이론", sub: "Apeiron", epithet: "쌍둥이 문지기", affiliation: "아타락시아의 태허", quote: "",
              body: "페라스와 함께 케논 밖으로 향하는 문을 관리하고 감독한다.",
              facts: [{ k: "이름의 뜻", v: "무한, 경계의 부재" }], image: "", mark: false
            }
          ]
        },
        {
          id: "observers-cast", title: "관측자",
          items: [
            {
              title: "에체티드", sub: "Æcetid", epithet: "시간의 관측자, 엘레이마의 작은 왕", affiliation: "관측소", quote: "",
              body: "타임키퍼라 불리는 시간의 관측자. 임브뤼네의 첨탑을 관리했으나 첨탑의 문이 열리며 침식되었다. 지금은 인게휘그드의 부속이 되어 자아를 대부분 상실했다.",
              facts: [{ k: "다른 이름", v: "타임키퍼" }, { k: "상태", v: "침식됨" }], image: "", mark: true
            },
            {
              title: "에아르드", sub: "", epithet: "공간의 관측자", affiliation: "관측소", quote: "",
              body: "코스모스타라 불리는 공간의 관측자. 첨탑의 문을 연 세 관측자 중 하나다.",
              facts: [{ k: "다른 이름", v: "코스모스타" }], image: "", mark: false
            },
            {
              title: "위르드", sub: "", epithet: "생명과 죽음의 관측자", affiliation: "관측소", quote: "",
              body: "존속한 차원의 영혼이 편입되는 질서의 주인. 첨탑의 문을 연 세 관측자 중 하나다.",
              facts: [], image: "", mark: false
            },
            {
              title: "엔데비르드네스", sub: "", epithet: "운명과 규칙의 관측자", affiliation: "관측소", quote: "",
              body: "첨탑의 문을 연 세 관측자 중 하나다.",
              facts: [], image: "", mark: false
            }
          ]
        },
        {
          id: "elaima-cast", title: "엘레이마",
          items: [
            {
              title: "인게휘그드", sub: "", epithet: "엘레이마의 의지", affiliation: "이름 붙일 수 없는 자들", quote: "",
              body: "에체티드를 부속으로 삼은 엘레이마의 의지.",
              facts: [], image: "", mark: true
            }
          ]
        }
      ]
    },
    {
      id: "npc",
      kind: "cast",
      title: "NPC",
      lead: "각 차원에서 만나는 이들",
      sections: []
    },
    {
      id: "glossary",
      kind: "doc",
      title: "용어",
      lead: "",
      sections: [
        {
          id: "terms", layout: "list", tone: "light",
          title: "", sub: "", lead: "", body: "",
          items: [
            { title: "케논", sub: "", body: "모든 차원의 상위에 위치한 근원적 영역", mark: false },
            { title: "모드세파", sub: "", body: "차원 자체. 세계의 의지와 차원의 의지를 지닌다.", mark: false },
            { title: "엘레이마", sub: "", body: "차원을 포식하는 존재. 무명, 이름 붙일 수 없는 자들이라고도 한다.", mark: true },
            { title: "엘레이마의 간섭", sub: "", body: "모드세파에 재앙을 유발하는 일", mark: true },
            { title: "포식", sub: "", body: "의지를 잃은 차원과 그 내부의 모든 영혼이 소실되는 일", mark: true },
            { title: "위르드의 질서", sub: "", body: "존속한 차원의 영혼이 편입되는 질서", mark: false },
            { title: "임브뤼네의 첨탑", sub: "", body: "엘레이마를 억제하는 시설. 에체티드가 관리했다.", mark: false }
          ]
        }
      ]
    }
  ]
};
