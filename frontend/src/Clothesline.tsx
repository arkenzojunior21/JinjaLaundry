import './auth.css';

export function Clothesline(){
  return <aside className="auth-courtyard" aria-hidden="true">
    <svg viewBox="0 0 320 420" preserveAspectRatio="xMidYMid slice" focusable="false">
      <rect width="320" height="420" fill="#f7dfbe"/>
      <circle cx="237" cy="96" r="50" fill="#ffab75"/>
      <path d="M0 330Q65 292 128 332T320 320V420H0Z" fill="#a4c2a6"/>
      <path d="M187 420V350a61 61 0 0 1 122 0v70" fill="#487867"/>
      <path d="M208 420v-68a40 40 0 0 1 80 0v68" fill="#315c50"/>
      <path d="M0 371q63-29 131 0t120 1l69-13v61H0Z" fill="#91aa8c"/>
      <g stroke="#324f47" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-15 107Q145 185 337 122" fill="none"/>
        <g className="line-shirt">
          <path d="m35 132 18-4q8 14 22 7l17 10 13 23-14 9-7-10-11 51-55-10 12-52-11 7-8-17Z" fill="#ad9ac5"/>
          <path d="m52 130q8 19 23 7M23 201l50 10" fill="none"/>
        </g>
        <g className="line-towel">
          <path d="m123 150 69 2-6 103q-31 6-67-5Z" fill="#fff5dc"/>
          <path d="m120 231 67 4m-67 4 66 4" stroke="#d47b5d" strokeWidth="4"/>
        </g>
        <g className="line-hanky">
          <path d="m221 149 56-9 9 54-53 9Z" fill="#72ad9e"/>
          <path d="m229 153 41-6 8 40-40 7Z" fill="none" stroke="#bce0cf"/>
        </g>
        {[ [48,132],[80,140],[129,152],[185,153],[226,148],[270,141] ].map(([x,y])=>
          <path key={x} d={`M${x} ${y-6}l-2 12`} stroke="#8b5f42" strokeWidth="5"/>)}
      </g>
    </svg>
  </aside>
}
