import { useState, useEffect, useRef } from "react";
import * as db from "../lib/db";
import type { ConsoleSnapshot } from "../lib/adminConsole";
import type { Member, Order } from "../store/useStore";
export function useConsoleSnapshot(
  enabled: boolean,
  days: number,
  revision: number,
) {
  const [state, setState] = useState<{
    data: ConsoleSnapshot | null;
    loading: boolean;
    error: string;
  }>({ data: null, loading: true, error: "" });
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setState((prev) => ({ ...prev, loading: true, error: "" }));
    });
    db.fetchConsoleSnapshot(days)
      .then((data) => {
        if (active) setState({ data, loading: false, error: "" });
      })
      .catch(() => {
        if (active)
          setState({ data: null, loading: false, error: "QUERY_FAILED" });
      });
    return () => {
      active = false;
    };
  }, [enabled, days, revision]);
  return state;
}
export function useConsolePage(
  enabled: boolean,
  kind: "members" | "orders",
  page: number,
  filter: string,
  search: string,
  revision: number,
  from = "",
  to = "",
) {
  const cursors=useRef<{key:string; pages:Map<number,db.OrderCursor>}>({key:'',pages:new Map()});
  const [state, setState] = useState<{
    members: Member[];
    orders: Order[];
    total: number;
    loading: boolean;
    error: string;
  }>({ members: [], orders: [], total: 0, loading: true, error: "" });
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    queueMicrotask(() => {
      if (active)
        setState({
          members: [],
          orders: [],
          total: 0,
          loading: true,
          error: "",
        });
    });
    const key=JSON.stringify([kind,filter,search,from,to]);
    if (cursors.current.key!==key || page===1) cursors.current={key,pages:new Map()};
    const cursor=cursors.current.pages.get(page) ?? null;
    const request=kind==='orders'
      ? db.fetchAdminOrderPage(filter,search,from,to,cursor).then(data=>{
          if(active && data.next)cursors.current.pages.set(page+1,data.next);
          return data;
        })
      : db.fetchConsolePage(kind,page,filter,search);
    request
      .then((data) => {
        if (active) setState({ ...data, loading: false, error: "" });
      })
      .catch(() => {
        if (active)
          setState({
            members: [],
            orders: [],
            total: 0,
            loading: false,
            error: "목록을 불러오지 못했습니다. 다시 조회해 주세요.",
          });
      });
    return () => {
      active = false;
    };
  }, [enabled, kind, page, filter, search, revision, from, to]);
  return state;
}
