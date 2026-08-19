# Arc Testnet Receipt

Arc Testnet에서 테스트넷 USDC를 직접 전송하고, 전송 해시를 Arcscan에서 확인하는 작은 정적 프론트엔드 앱입니다. 연결된 지갑 주소의 최근 USDC 전송 내역도 Arcscan의 공개 API에서 읽어 보여줍니다.

> 이 앱은 테스트넷 전용입니다. 테스트넷 USDC는 실질 가치가 없으며, 개인키·시드 문구·서버 비밀값을 저장하지 않습니다. 지갑 연결과 전송은 항상 사용자의 브라우저 지갑에서 직접 승인됩니다.

## 기능

앱은 MetaMask·Rabby 등 EVM 브라우저 지갑을 연결하고 Arc Testnet으로 전환합니다. Arc Testnet Chain ID는 `5042002`, RPC는 `https://rpc.testnet.arc.io`, 탐색기는 `https://testnet.arcscan.app`입니다. 테스트넷 USDC 전송을 서명한 뒤 트랜잭션 해시와 Arcscan 링크를 표시합니다.

지갑이 연결되면 Arcscan 공개 API에서 해당 주소의 최근 USDC 토큰 전송을 불러옵니다. 각 기록에는 송금/수신 방향, 금액, 상대 주소, 시간, 성공/실패 상태, Arcscan 링크가 표시됩니다. 기록은 브라우저나 앱 서버에 저장하지 않습니다.

## 로컬 실행

Node.js 22 이상과 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev
```

브라우저에서 표시된 개발 서버 주소를 열고 브라우저 지갑을 연결합니다. 타입 검사와 production 빌드는 다음 명령으로 실행합니다.

```bash
pnpm check
pnpm build
```

## 테스트넷 사용 순서

먼저 [Circle Faucet](https://faucet.circle.com/)에서 Arc Testnet을 선택해 테스트넷 USDC를 받습니다. 앱에서 `Connect wallet`을 누르면 Arc Testnet 네트워크 전환 또는 추가 요청이 표시됩니다. 수신자 주소와 소량의 테스트넷 USDC를 입력하고 지갑에서 전송을 승인합니다. 전송이 제출되면 `Open Arcscan`으로 공개 거래 기록을 확인할 수 있습니다. 잠시 뒤 `Your Arc trail`의 `Refresh history`를 누르면 과거 전송 내역을 다시 읽습니다.

테스트넷이므로 실제 자산을 보내지 마십시오. 시드 문구나 개인키를 앱 입력창·Discord·문서·지원 채널에 붙여넣지 마십시오.

## 무료 Vercel 배포

GitHub에 이 저장소를 push한 뒤 [Vercel](https://vercel.com/)에서 `Add New → Project`를 선택하고 저장소를 import합니다. Framework는 Vite로 감지되며, 저장소의 `vercel.json`이 `pnpm build`와 `dist/public`을 설정합니다. 별도 환경변수는 필요하지 않습니다. `Deploy`를 누르면 무료 요금제의 정적 배포가 생성됩니다.

Vercel Dashboard에서 `Build and Deployment Settings`를 열어 다음 값이 보이는지 확인할 수 있습니다.

| 항목 | 값 |
|---|---|
| Build command | `pnpm build` |
| Output directory | `dist/public` |
| Install command | `pnpm install --frozen-lockfile` |
| Node.js | Vercel 기본값 또는 22 이상 |

## 무료 Netlify 배포

GitHub에 저장소를 push한 뒤 [Netlify](https://app.netlify.com/)에서 `Add new site → Import an existing project`를 선택합니다. 저장소를 연결하면 `netlify.toml`이 다음 설정을 적용합니다.

| 항목 | 값 |
|---|---|
| Build command | `pnpm build` |
| Publish directory | `dist/public` |
| Node.js | `22` |

`netlify.toml`의 SPA redirect는 새로고침 시 React 라우팅이 깨지지 않도록 모든 경로를 `index.html`로 연결합니다. 이 앱은 현재 단일 화면이지만, 이후 `/history` 같은 경로를 추가해도 같은 설정을 사용할 수 있습니다.

## 공개 RPC·Arcscan API 참고

전송은 브라우저 지갑이 Arc Testnet RPC를 사용해 직접 서명합니다. 히스토리는 `https://testnet.arcscan.app/api`의 공개 `account/tokentx` 응답을 사용합니다. 공개 API의 요청 제한이나 CORS 정책이 변경되면 히스토리 패널이 일시적으로 실패할 수 있으며, 이 경우 `Retry`를 사용하거나 Arcscan에서 주소를 직접 검색할 수 있습니다. 본 앱은 API 키를 포함하지 않습니다.

## 참고 문서

- [Arc Build](https://docs.arc.io/build)
- [Arc Wallet and Network Setup](https://docs.arc.io/arc/references/connect-to-arc)
- [Arc Deploy on Testnet](https://docs.arc.io/arc/tutorials/deploy-on-arc)
- [Send Tokens Quickstart](https://docs.arc.io/app-kit/quickstarts/send-tokens-same-chain)
- [Arc Contract Addresses](https://docs.arc.io/arc/references/contract-addresses)
- [Circle Testnet Faucet](https://faucet.circle.com/)
