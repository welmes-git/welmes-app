import {useAdminLanguage} from '../../context/AdminLanguageContext';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import * as db from '../../lib/db';
import { useStore } from '../../store/useStore';
import {
  GROWTH_REASONS,
  growthNameValid,
  growthSeed,
} from '../../lib/catalogGrowth';
import type { GrowthItem, GrowthQueue } from '../../lib/catalogGrowth';
import { slugifyProductName } from '../../lib/nameReview';
import { productPath } from '../../lib/productUrl';
export default function CatalogGrowth() {
 const {a} = useAdminLanguage();

  const [queue, setQueue] = useState<GrowthQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('active');
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<GrowthItem | null>(null);
  useEffect(() => {
    let alive = true;
    db.fetchGrowthQueue(page * 25, filter, submittedSearch)
      .then((data) => {
        if (alive) {
          setQueue(data);
          setError('');
        }
      })
      .catch(() => {
        if (alive)
          setError(
            '성장 관리 데이터를 불러오지 못했습니다. DB 기능 적용과 관리자 권한을 확인해 주세요.',
          );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [page, filter, submittedSearch, revision]);
  const refresh = useCallback(() => {
    setLoading(true);
    setRevision((v) => v + 1);
  }, []);
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">{a("매출 성장 · 검색 공개")}</h2>
        <p className="text-sm text-ink-500 mt-2">{a("기존 활성 상품 → 주문 준비 상품 → 비활성 상품 순서로 검수합니다. 우선순위는 최근 90일 결제 완료 주문과 운영 준비도를 반영하며, 예상 매출이나 검색 수요를 의미하지 않습니다.")}</p>
      </div>
      {queue && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            [a('전체 상품'), queue.summary.total],
            [a('활성 상품'), queue.summary.active],
            [a('검색 공개 조건 충족'), queue.summary.published],
            [a('기술 준비 완료 · 검수 대기'), queue.summary.ready],
            [a('정보 보완 필요'), queue.summary.blocked],
          ].map(([label, count]) => (
            <div key={a(String(label))} className="border border-line bg-[#FAFAF8] p-4">
              <p className="text-xs text-ink-500">{a(String(label))}</p>
              <strong className="text-xl">{count}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="border border-line p-4 text-sm bg-white">{a("공급·재고와 바이어 가격을 확인한 뒤 공개합니다. 가입 전에는 상품 설명을 제공하고, 도매 가격과 주문은 승인 회원에게만 제공합니다. 상품 공개는 Google의 실제 검색 등록을 보장하지 않습니다.")}</div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setLoading(true);
          setPage(0);
          setSubmittedSearch(search);
          setRevision((v) => v + 1);
        }}
        className="flex flex-wrap gap-2"
      >
        <select
          aria-label={a("공개 작업 필터")}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(0);
            setLoading(true);
          }}
          className="border border-line p-2 text-sm"
        >
          {[
            ['active', a('활성 상품 · 미공개')],
            ['ready', a('기술 준비 완료')],
            ['blocked', a('정보 보완 필요')],
            ['inactive', a('비활성 상품')],
            ['published', a('검색 공개 조건 충족')],
            ['all', a('전체')],
          ].map(([value, label]) => (
            <option key={value} value={value}>
              {a(String(label))}
            </option>
          ))}
        </select>
        <input
          aria-label={a("상품·브랜드 검색")}
          maxLength={200}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-line p-2 text-sm flex-1"
          placeholder={a("상품명, 브랜드, 상품 ID")}
        />
        <button className="bg-ink-900 text-white px-4 text-sm">{a("검색")}</button>
        <button
          type="button"
          aria-label={a("성장 목록 새로고침")}
          onClick={refresh}
          className="border border-line p-2"
        >
          <RefreshCw size={16} />
        </button>
      </form>
      {error ? (
        <div role="alert" className="border border-red-200 p-4 text-sm">
          {a(error)}
          <button className="underline ml-3" onClick={refresh}>{a("다시 시도")}</button>
        </div>
      ) : loading ? (
        <p role="status" className="flex gap-2 text-sm">
          <Loader2 className="animate-spin" size={16} />{a("목록 조회 중…")}</p>
      ) : (
        <>
          <div className="overflow-x-auto border border-line">
            <table className="w-full text-sm">
              <thead className="bg-[#FAFAF8]">
                <tr>
                  {[
                    a('상품 / 검수 후보'),
                    a('준비 상태'),
                    a('최근 90일 결제'),
                    a('작업'),
                  ].map((label) => (
                    <th key={a(String(label))} className="text-left p-3">
                      {a(String(label))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {queue?.items.map((item) => (
                  <tr key={item.product.id} className="border-t border-line">
                    <td className="p-3 max-w-[430px]">
                      <p className="font-medium">
                        {item.candidate || item.product.name}
                      </p>
                      <p className="text-xs text-ink-500 mt-1">
                        #{item.product.id} · {item.product.brand} ·{' '}
                        {item.product.status === 'active' ? a('활성') : a('비활성')}
                      </p>
                      <p className="text-xs text-ink-500 mt-1">{a("원문:")}{item.product.name}
                      </p>
                    </td>
                    <td className="p-3">
                      {item.blockers.length ? (
                        item.blockers.map((code) => (
                          <p key={code} className="text-xs text-amber-700">
                            {a(GROWTH_REASONS[code] || code)}
                          </p>
                        ))
                      ) : (
                        <p className="text-xs">
                          {item.published
                            ? a('검색 공개 조건 충족')
                            : a('공급·콘텐츠 검수 후 공개 가능')}
                        </p>
                      )}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {item.paidOrders}{a("건 /")}{item.paidUnits}{a("개")}</td>
                    <td className="p-3">
                      <button
                        onClick={() => setSelected(item)}
                        className="underline whitespace-nowrap"
                      >{a("검수 열기")}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!queue?.items.length && (
              <p className="p-5 text-sm">{a("해당 조건의 상품이 없습니다.")}</p>
            )}
          </div>
          <div className="flex items-center justify-between text-sm">
            <span>
              {queue?.total || 0}{a("개 ·")}{page + 1}{a("페이지")}</span>
            <div className="flex gap-3">
              <button
                disabled={page === 0}
                onClick={() => {
                  setPage((p) => p - 1);
                  setLoading(true);
                }}
              >{a("이전")}</button>
              <button
                disabled={(page + 1) * 25 >= (queue?.total || 0)}
                onClick={() => {
                  setPage((p) => p + 1);
                  setLoading(true);
                }}
              >{a("다음")}</button>
            </div>
          </div>
        </>
      )}
      {selected && (
        <GrowthReview
          key={selected.product.id}
          item={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            useStore.getState().invalidateCatalog();
            refresh();
          }}
        />
      )}
    </section>
  );
}
function GrowthReview({
  item,
  onClose,
  onSaved,
}: {
  item: GrowthItem;
  onClose: () => void;
  onSaved: () => void;
}) {
 const {a} = useAdminLanguage();

  const [input, setInput] = useState(() => growthSeed(item));
  const [supply, setSupply] = useState(false);
  const [content, setContent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remaining = item.blockers.filter((code) => code !== 'english_name');
  const ready =
    !remaining.length &&
    growthNameValid(input.name) &&
    growthNameValid(input.title.slice(0, 120)) &&
    !/[\u3040-\u30ff\u3400-\u9fff]/u.test(input.description) &&
    input.description.trim().length >= 20 &&
    supply &&
    content &&
    !item.published;
  async function save() {
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      await db.launchGrowthProduct(item, input, supply, content);
      useStore
        .getState()
        .showToast(
          a('상품명 승인·주소 생성·검색 공개 준비를 완료했습니다.'),
          'success',
        );
      onSaved();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(
        message.includes('PRODUCT_CHANGED')
          ? '상품 정보가 변경됐습니다. 닫고 목록을 새로고침한 뒤 다시 검수해 주세요.'
          : '공개 저장에 실패했습니다. 목록을 새로고침해 최신 정보를 확인해 주세요.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="bg-white sm:max-w-3xl max-h-[90vh] overflow-y-auto rounded-none space-y-4"
      >
        <DialogTitle className="sr-only">{a("상품 검색 공개 검수")}</DialogTitle>
        <DialogDescription className="sr-only">{a("원문과 공급 조건을 검수한 뒤 검색 공개를 승인합니다.")}</DialogDescription>
        <div className="flex justify-between">
          <h3 className="font-bold">{a("상품 #")}{item.product.id}{a("검수")}</h3>
          <button disabled={busy} onClick={onClose}>{a("닫기")}</button>
        </div>
        <p className="text-sm">{a("제조사 원문:")}{item.product.name}</p>
        {item.product.image && (
          <img
            src={item.product.image}
            alt={a("상품 대표 이미지 검수")}
            className="h-32 w-32 object-contain"
          />
        )}
        <p className="text-sm whitespace-pre-line max-h-48 overflow-auto border border-line p-3">
          {item.product.description}
        </p>
        <p className="text-xs text-ink-500">{a("영문 상세:")}{Object.entries(item.product.descriptionI18n?.en || {}).map(([key, value]) => `${key}: ${String(value)}`).join('\n') || a('미등록')}
        </p>
        <p className="text-sm">{a("등록 재고")}{item.product.stock??a("미확정")}{a("개 · 바이어 기준가 ¥")}{item.product.wholesalePrice.toLocaleString()}{a("· 세트 옵션")}{' '}
          {item.product.setOptions?.length || 0}{a("개")}</p>
        <div className="border border-line p-3 text-sm">
          {item.product.setOptions?.map((option) => (
            <p key={option.id}>
              {option.id} · {option.unitsPerSet}{a("개/세트 · ¥")}{option.wholesalePrice.toLocaleString()} · {option.description}
            </p>
          ))}
        </div>
        <p className="text-xs text-ink-500">{a("등록된 재고·가격은 실시간 공급 보장이 아닙니다. 이번 주문의 공급 가능 여부와 세트별 바이어 가격을 확인해 주세요.")}</p>
        <label className="block text-sm">{a("검수 영문 상품명")}<input
            value={input.name}
            maxLength={120}
            onChange={(e) =>
              setInput((v) => ({
                ...v,
                name: e.target.value,
                slug:
                  item.product.seoSlug ||
                  slugifyProductName(e.target.value, item.product.id),
              }))
            }
            className="block w-full border border-line p-2 mt-1"
          />
        </label>
        <label className="block text-sm">{a("검색 제목")}<input
            maxLength={160}
            value={input.title}
            onChange={(e) => setInput((v) => ({ ...v, title: e.target.value }))}
            className="block w-full border border-line p-2 mt-1"
          />
        </label>
        <label className="block text-sm">{a("검색 설명")}<textarea
            maxLength={300}
            value={input.description}
            onChange={(e) =>
              setInput((v) => ({ ...v, description: e.target.value }))
            }
            className="block w-full border border-line p-2 mt-1"
          />
        </label>
        <p className="text-xs break-all">{a("고정 주소: /products/")}{item.product.id}/{input.slug}
        </p>
        {remaining.length > 0 && (
          <div role="alert" className="text-sm text-amber-700">{a("공개 전 보완:")}{' '}
            {remaining.map((code) => a(GROWTH_REASONS[code] || code)).join(', ')}{a(". 기존 상품 관리에서 정보를 보완해 주세요.")}</div>
        )}
        <label className="flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={supply}
            onChange={(e) => setSupply(e.target.checked)}
          />{a("공급 가능 여부·재고·세트별 바이어 가격을 확인했습니다.")}</label>
        <label className="flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={content}
            onChange={(e) => setContent(e.target.checked)}
          />{a("원문과 번역의 상품명·용량·옵션·설명·이미지를 대조했습니다.")}</label>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {a(error)}
          </p>
        )}
        <div className="flex gap-4 items-center">
          <button
            disabled={!ready || busy}
            onClick={save}
            className="bg-ink-900 text-white px-5 py-2 text-sm disabled:opacity-40"
          >
            {busy
              ? a('저장 중…')
              : item.published
                ? a('이미 검색 공개 조건 충족')
                : a('승인하고 검색 공개')}
          </button>
          <Link
            target="_blank"
            to={productPath(item.product)}
            className="underline text-sm"
          >{a("현재 상품 보기")}</Link>
        </div>
        <p className="text-xs text-ink-500">{a("승인하면 영문명과 검색 주소를 저장하고 상품을 활성화합니다. 기존 고정 주소·가격·재고는 바꾸지 않습니다. 언어별 검색 공개는 번역 준비 상태에 따라 자동 반영됩니다.")}</p>
      </DialogContent>
    </Dialog>
  );
}
