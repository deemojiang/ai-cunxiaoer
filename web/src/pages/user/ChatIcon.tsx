const paths = {
  doc: 'M5 4a1 1 0 0 1 1-1h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1ZM14 3v6h5M9 13h6M9 17h4',
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4.5 21a7.5 7.5 0 0 1 15 0',
  back: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  refresh: 'M20 10a8.3 8.3 0 0 0-14-4L3 9m0-5v5h5m-4 5a8.3 8.3 0 0 0 14 4l3-3m0 5v-5h-5',
  ask: 'M5 19 18 6M7 6h11v11',
  mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3',
  clip: 'M20 11 11 20A6 6 0 0 1 2.5 11.5L12 2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 1 1-2.8-2.8L14 5.8',
  send: 'M12 20V4M5 11l7-7 7 7',
  settings:
    'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  orders: 'M5 4h4m6 0h4v17H5V4m4-2h6v4H9zM9 11h6m-6 5h4',
};

const pictures: Record<string, JSX.Element> = {
  brand: (
    <>
      <circle cx="27" cy="9" r="5" fill="#ffae32" />
      <path d="M1 26 12 8q2-4 5 0l12 18Z" fill="#0a9a91" />
      <path d="M9 27 23 14q2-2 4 1l8 12Z" fill="#41bf79" />
      <path d="M2 27Q10 21 21 26T36 27L36 32H2Z" fill="#53b7db" />
      <path d="M1 27Q10 21 21 26T36 27" fill="none" stroke="#e6fbff" strokeWidth="2" />
    </>
  ),
  stars: (
    <>
      <path fill="#00a59c" d="M14 6Q15 18 27 20 15 22 14 34 12 22 1 20 12 18 14 6Z" />
      <path fill="#45c5d0" d="M27 0Q28 8 35 9 28 10 27 18 26 10 19 9 26 8 27 0Z" />
    </>
  ),
  problem: (
    <>
      <rect x="2" y="5" width="31" height="23" rx="8" fill="#488cfa" />
      <path fill="#488cfa" d="M8 25v8l10-7" />
      <path stroke="#fff" strokeWidth="3" strokeLinecap="round" d="M10 13h14M10 20h8" />
      <circle cx="29" cy="8" r="5" fill="#87d8ff" />
    </>
  ),
  repair: (
    <>
      <path
        fill="#ff9138"
        d="M32 8a10 10 0 0 1-12 12L10 31a5 5 0 0 1-7-7l11-10A10 10 0 0 1 27 3l-7 7 5 5Z"
      />
      <circle cx="7" cy="27" r="2" fill="white" />
      <path d="m6 4 24 26" stroke="#ffc35d" strokeLinecap="round" strokeWidth="5" />
      <path d="m22 22 8 8" stroke="#ff8c29" strokeLinecap="round" strokeWidth="8" />
    </>
  ),
  sell: (
    <>
      <path d="M18 15Q2 16 4 4q14-1 14 11" fill="#9dda52" />
      <path d="M17 16Q16 1 32 2q0 14-15 14" fill="#0fae70" />
      <path d="M3 16h30l-3 13q-1 3-4 3H10q-3 0-4-3Z" fill="#15b68d" />
      <rect x="1" y="14" width="34" height="6" rx="3" fill="#4fdaa5" />
      <path d="M13 23v5m10-5v5" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  policy: (
    <>
      <rect x="5" y="3" width="24" height="30" rx="5" fill="#8075ef" />
      <path d="M11 11h11m-11 6h7" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <circle cx="26" cy="25" r="8" fill="#b6a2ff" />
      <path d="m22 25 3 3 5-6" stroke="white" fill="none" strokeWidth="2.5" />
    </>
  ),
  hall: (
    <>
      <path fill="#ffab4b" d="M5 13h26v5H5zM6 19h5v10H6zm10 0h4v10h-4zm9 0h5v10h-5z" />
      <path fill="#f47940" d="M2 12Q11 10 18 2q7 8 16 10v3H2Z" />
      <rect x="2" y="28" width="32" height="5" rx="2.5" fill="#f47940" />
    </>
  ),
  medical: (
    <>
      <rect x="12" y="4" width="12" height="12" rx="3" stroke="#ff949d" strokeWidth="4" fill="none" />
      <rect x="2" y="9" width="32" height="23" rx="6" fill="#ff647c" />
      <path d="M18 15v11m-5.5-5.5h11" stroke="white" strokeLinecap="round" strokeWidth="4" />
    </>
  ),
  village: (
    <>
      <path d="M6 13h24v16q0 3-3 3H9q-3 0-3-3Z" fill="#24b8c9" />
      <path
        d="m4 16 14-12 14 12"
        stroke="#67dce3"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path fill="white" d="M14 32v-9a4 4 0 0 1 8 0v9Z" />
    </>
  ),
  skill: (
    <>
      <path d="M7 16v9q11 10 22 0v-9" fill="#5277db" />
      <path d="M1 14 18 5l17 9-17 9z" fill="#76aaff" />
      <path stroke="#ffab39" strokeWidth="3" d="M33 14v12" />
    </>
  ),
  health: (
    <>
      <path fill="#ff7386" d="M18 32C-14 13 10-5 18 10 26-5 50 13 18 32Z" />
      <path stroke="#fff" strokeWidth="2.5" d="M6 19h8l3-6 3 11 3-5h7" fill="none" />
    </>
  ),
  job: (
    <>
      <rect x="11" y="4" width="14" height="13" rx="3" fill="none" stroke="#5983e5" strokeWidth="4" />
      <rect x="2" y="9" width="32" height="23" rx="5" fill="#5983e5" />
      <rect x="2" y="9" width="32" height="12" rx="5" fill="#83baff" />
      <rect x="15" y="17" width="6" height="8" rx="2" fill="white" />
    </>
  ),
  meal: (
    <>
      <path stroke="#ff9740" strokeWidth="3" strokeLinecap="round" d="M18 3v8M10 6v5m16-5v5" />
      <path d="M2 15h32a16 16 0 0 1-32 0" fill="#ffb449" />
      <rect x="9" y="28" width="18" height="5" rx="2.5" fill="#fa8830" />
    </>
  ),
  help: (
    <>
      <circle cx="25" cy="12" r="6" fill="#60dba3" />
      <path d="M15 29q0-11 10-11t10 11Z" fill="#60dba3" />
      <circle cx="12" cy="10" r="7" fill="#13b499" />
      <path d="M1 31q0-13 11-13t12 13Z" fill="#13b499" />
    </>
  ),
  more: (
    <>
      <rect x="4" y="4" width="12" height="12" rx="4" fill="#5791b0" />
      <rect x="4" y="20" width="12" height="12" rx="4" fill="#5791b0" />
      <rect x="20" y="4" width="12" height="12" rx="4" fill="#88bfd4" />
      <rect x="20" y="20" width="12" height="12" rx="4" fill="#5791b0" />
    </>
  ),
};

export function ChatIcon({ name }: { name: string }) {
  const path = paths[name as keyof typeof paths];
  return path ? (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 36 36">
      {pictures[name] ??
        pictures[
          (
            {
              manual: 'problem',
              idea: 'policy',
              buy: 'sell',
              assist: 'help',
              event: 'hall',
              volunteer: 'health',
              sport: 'skill',
              redeem: 'sell',
              rent: 'village',
              landlord: 'village',
              visitor: 'brand',
            } as Record<string, string>
          )[name]
        ] ??
        pictures.more}
    </svg>
  );
}
