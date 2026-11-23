import AdminLanguageSelect from "./AdminLanguageSelect";
import {useAdminLanguage} from '../../context/AdminLanguageContext';
import { useEffect } from "react";
import { useStore } from "../../store/useStore";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";
export default function AdminModal({
  title,
  busy = false,
  wide = false,
  onClose,
  children,
}: {
  title: string;
  busy?: boolean;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
 const {a} = useAdminLanguage();

  const toast=useStore(s=>s.toast);const clearToast=useStore(s=>s.clearToast);
  useEffect(()=>{clearToast();},[clearToast]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={`p-0 border-0 ${wide ? "sm:max-w-[1240px]" : "sm:max-w-[720px]"} bg-white max-h-[90vh] overflow-y-auto rounded-sm`}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{a("내용을 확인하고 변경 사항을 저장하세요.")}</DialogDescription>
        {toast?.type==='error'&&<p role="alert" className="p-4 border-b border-line text-sm text-red-700">{a(toast.message)}</p>}
        <div className="flex justify-end p-3 border-b border-line"><AdminLanguageSelect/></div>
        {children}
      </DialogContent>
    </Dialog>
  );
}
