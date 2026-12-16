import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Archive, FileText, Library, ListTodo, Trash2, X } from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import notesifyLogo from "@/assets/notesify-favicon.svg";
import { mobileDrawerVariants, mobileBackdropVariants } from "@/lib/drawerAnimation";

type Props = {
  open: boolean;
  onClose: () => void;
};

type NavRowProps = {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
};

const NavRow = ({ icon: Icon, label, active, onClick }: NavRowProps) => (
  <button
    type="button"
    onClick={onClick}
    className={`mobile-drawer-nav-row ${active ? "mobile-drawer-nav-row-active" : ""}`}
  >
    <Icon size={17} className="mobile-drawer-nav-icon" />
    <span className="mobile-drawer-nav-label">{label}</span>
  </button>
);

const MobileDrawer = ({ open, onClose }: Props) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { noteId } = useParams();
  const p = location.pathname;

  const [hasOpened, setHasOpened] = useState(open);

  useEffect(() => {
    if (open) setHasOpened(true);
  }, [open]);

  // Auto-close when user navigates by tapping a link inside the drawer
  useEffect(() => {
    if (open) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const go = (path: string) => navigate(path);

  const isAllNotes  = !p.startsWith("/favorites") && !p.startsWith("/archive") && !p.startsWith("/trash") && !p.startsWith("/chat") && !p.startsWith("/search") && !p.startsWith("/profile") && !p.startsWith("/folders");


  if (!hasOpened) return null;

  return (
    <>
          {/* Backdrop */}
          <motion.div
            className="mobile-drawer-backdrop"
            variants={mobileBackdropVariants}
            initial={open ? "closed" : false}
            animate={open ? "open" : "closed"}
            style={{ pointerEvents: open ? "auto" : "none" }}
            onClick={onClose}
          />

          {/* Drawer panel */}
          <motion.div
            className="mobile-drawer-panel"
            variants={mobileDrawerVariants}
            initial={open ? "closed" : false}
            animate={open ? "open" : "closed"}
            style={{ pointerEvents: open ? "auto" : "none" }}
          >
            {/* Header */}
            <div className="mobile-drawer-header">
              <div className="mobile-drawer-brand">
                <div className="relative">
                  <div className="absolute inset-0 rounded-lg bg-white/5 blur-md" />
                  <div className="relative w-7 h-7 rounded-lg overflow-hidden bg-black">
                    <img
                      src={notesifyLogo}
                      alt="Notesify"
                      width={28}
                      height={28}
                      className="w-full h-full object-cover scale-[1.15]"
                    />
                  </div>
                </div>
                <span className="mobile-drawer-brand-name">Notesify</span>
              </div>
              <button
                type="button"
                className="mobile-drawer-close"
                onClick={onClose}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable content */}
            <div className="mobile-drawer-content custom-scrollbar">

              {/* ── Top nav links ── */}
              <div className="mobile-drawer-nav-section">
                <NavRow
                  icon={FileText}
                  label="All Notes"
                  active={isAllNotes}
                  onClick={() => go(noteId ? `/note/${noteId}` : "/")}
                />
              </div>

              <div className="mobile-drawer-divider" />

              {/* ── Bottom nav links ── */}
              <div className="mobile-drawer-nav-section mt-2 pb-4">
                <NavRow
                  icon={Library}
                  label="Notebooks"
                  active={p.startsWith("/folders")}
                  onClick={() => go("/folders")}
                />
                <NavRow
                  icon={ListTodo}
                  label="Todos"
                  active={p.startsWith("/todos")}
                  onClick={() => go("/todos")}
                />
                <NavRow
                  icon={Archive}
                  label="Archive"
                  active={p.startsWith("/archive")}
                  onClick={() => go("/archive")}
                />
                <NavRow
                  icon={Trash2}
                  label="Trash"
                  active={p.startsWith("/trash")}
                  onClick={() => go("/trash")}
                />
              </div>
            </div>
          </motion.div>
    </>
  );
};

export default MobileDrawer;
