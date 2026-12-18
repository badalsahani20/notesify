package in.notesify.app;

import android.content.Context;
import android.graphics.Rect;
import android.util.AttributeSet;
import android.view.ActionMode;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;
import com.getcapacitor.CapacitorWebView;

/**
 * Capacitor WebView that can hide the native Android text-selection toolbar
 * (Copy / Share / Select all) while the ProseMirror editor has an active text
 * selection. The editor renders its own bubble menu, so the system ActionMode
 * otherwise overlaps it. Selection handles and non-editor inputs keep their
 * normal native behaviour.
 */
public class NotesifyWebView extends CapacitorWebView {

    private volatile boolean suppressEditorSelectionMenu = false;

    public NotesifyWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    public void setSuppressEditorSelectionMenu(boolean suppress) {
        this.suppressEditorSelectionMenu = suppress;
    }

    @Override
    public ActionMode startActionMode(ActionMode.Callback callback) {
        return super.startActionMode(wrapCallback(callback));
    }

    @Override
    public ActionMode startActionMode(ActionMode.Callback callback, int type) {
        return super.startActionMode(wrapCallback(callback), type);
    }

    private ActionMode.Callback wrapCallback(ActionMode.Callback callback) {
        if (callback == null || callback instanceof SelectionGuardCallback) {
            return callback;
        }
        return new SelectionGuardCallback(callback);
    }

    /**
     * Keep the WebView's own ActionMode lifecycle and callback (including the
     * Callback2 selection rect) intact, but empty the menu while our editor
     * owns the selection. Chromium can clear the selection if ActionMode
     * creation is rejected outright, so we only clear menu items.
     */
    private final class SelectionGuardCallback extends ActionMode.Callback2 {
        private final ActionMode.Callback delegate;

        SelectionGuardCallback(ActionMode.Callback delegate) {
            this.delegate = delegate;
        }

        private void clearMenuIfNeeded(Menu menu) {
            if (menu != null && suppressEditorSelectionMenu) {
                menu.clear();
            }
        }

        @Override
        public boolean onCreateActionMode(ActionMode mode, Menu menu) {
            boolean created = delegate.onCreateActionMode(mode, menu);
            if (created) {
                clearMenuIfNeeded(menu);
            }
            return created;
        }

        @Override
        public boolean onPrepareActionMode(ActionMode mode, Menu menu) {
            boolean prepared = delegate.onPrepareActionMode(mode, menu);
            clearMenuIfNeeded(menu);
            return prepared;
        }

        @Override
        public boolean onActionItemClicked(ActionMode mode, MenuItem item) {
            return delegate.onActionItemClicked(mode, item);
        }

        @Override
        public void onDestroyActionMode(ActionMode mode) {
            delegate.onDestroyActionMode(mode);
        }

        @Override
        public void onGetContentRect(ActionMode mode, View view, Rect outRect) {
            if (delegate instanceof ActionMode.Callback2) {
                ((ActionMode.Callback2) delegate).onGetContentRect(mode, view, outRect);
            } else {
                super.onGetContentRect(mode, view, outRect);
            }
        }
    }
}
