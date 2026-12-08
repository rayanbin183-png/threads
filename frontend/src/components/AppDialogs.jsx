export function AppDialogs({
  cropSource,
  setCropSource,
  cropStageRef,
  cropImageRef,
  cropOffset,
  cropZoom,
  setCropZoom,
  setCropOffset,
  startCropDrag,
  moveCropDrag,
  endCropDrag,
  applyProfileCrop,
  blockedNotice,
  setBlockedNotice,
  go,
  pendingBlock,
  blockBusy,
  setPendingBlock,
  confirmBlockChange,
  showSignOutConfirmation,
  setShowSignOutConfirmation,
  confirmSignOut,
}) {
  return (
    <>
      {cropSource && (
        <div
          className="modal-backdrop profile-cropper-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCropSource('');
          }}
        >
          <section
            className="profile-cropper"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-crop-title"
          >
            <div className="cropper-heading">
              <div>
                <span className="eyebrow">PROFILE PHOTO</span>
                <h2 id="profile-crop-title">Adjust your photo</h2>
              </div>
              <button
                className="cropper-close"
                type="button"
                aria-label="Cancel photo crop"
                onClick={() => setCropSource('')}
              >
                ×
              </button>
            </div>
            <p className="cropper-help">Drag to position your photo, then adjust the zoom.</p>
            <div
              className="crop-stage"
              ref={cropStageRef}
              onPointerDown={startCropDrag}
              onPointerMove={moveCropDrag}
              onPointerUp={endCropDrag}
              onPointerCancel={endCropDrag}
              onLostPointerCapture={endCropDrag}
            >
              <img
                ref={cropImageRef}
                src={cropSource}
                alt="Crop preview"
                draggable="false"
                style={{
                  transform: `translate(${cropOffset.x}px, ${cropOffset.y}px) scale(${cropZoom})`,
                }}
              />
              <span className="crop-circle" aria-hidden="true" />
            </div>
            <label className="crop-zoom-control">
              <span>Zoom</span>
              <input
                type="range"
                min="1"
                max="3"
                step="0.01"
                value={cropZoom}
                onChange={(event) => {
                  setCropZoom(Number(event.target.value));
                  setCropOffset({ x: 0, y: 0 });
                }}
              />
            </label>
            <div className="cropper-actions">
              <button className="outline-button" type="button" onClick={() => setCropSource('')}>
                Cancel
              </button>
              <button className="black-button" type="button" onClick={applyProfileCrop}>
                Apply crop
              </button>
            </div>
          </section>
        </div>
      )}
      {blockedNotice && (
        <div className="modal-backdrop blocked-backdrop">
          <section
            className="confirm-modal blocked-popup"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="blocked-title"
            aria-describedby="blocked-description"
          >
            <span className="confirm-icon warning">!</span>
            <span className="eyebrow">ACCOUNT ACCESS</span>
            <h2 id="blocked-title">You are blocked</h2>
            <p id="blocked-description">
              Your account was blocked by the store administrator. You have been signed out and
              cannot use protected customer features.
            </p>
            <div className="confirm-actions">
              <button
                className="black-button"
                onClick={() => {
                  setBlockedNotice(false);
                  go('login');
                }}
              >
                Go to login
              </button>
            </div>
          </section>
        </div>
      )}
      {pendingBlock && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (!blockBusy && event.target === event.currentTarget) setPendingBlock(null);
          }}
        >
          <section
            className="confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-description"
          >
            <span className={`confirm-icon ${pendingBlock.blocked ? 'warning' : ''}`}>
              {pendingBlock.blocked ? '!' : '✓'}
            </span>
            <h2 id="confirm-title">
              {pendingBlock.blocked ? 'Block this customer?' : 'Unblock this customer?'}
            </h2>
            <p id="confirm-description">
              {pendingBlock.blocked ? (
                <>
                  <b>{pendingBlock.name}</b> will lose access to protected customer features. You
                  can restore access later.
                </>
              ) : (
                <>
                  <b>{pendingBlock.name}</b> will be able to access protected customer features
                  again.
                </>
              )}
            </p>
            <div className="confirm-actions">
              <button
                className="outline-button"
                disabled={blockBusy}
                onClick={() => setPendingBlock(null)}
              >
                Cancel
              </button>
              <button
                className={`black-button ${pendingBlock.blocked ? 'block-confirm' : ''}`}
                disabled={blockBusy}
                onClick={confirmBlockChange}
              >
                {blockBusy
                  ? 'Please wait…'
                  : pendingBlock.blocked
                    ? 'Block customer'
                    : 'Unblock customer'}
              </button>
            </div>
          </section>
        </div>
      )}
      {showSignOutConfirmation && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowSignOutConfirmation(false);
          }}
        >
          <section
            className="confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="sign-out-title"
            aria-describedby="sign-out-description"
          >
            <span className="confirm-icon warning">!</span>
            <h2 id="sign-out-title">Sign out?</h2>
            <p id="sign-out-description">Are you sure you want to sign out of your account?</p>
            <div className="confirm-actions">
              <button
                className="outline-button"
                onClick={() => setShowSignOutConfirmation(false)}
              >
                Stay signed in
              </button>
              <button className="black-button" onClick={confirmSignOut}>
                Sign out
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
