import { Field } from '../components/FormFields.jsx';

export function ProfileDetailsTab({
  user,
  selectedProfileImage,
  saveProfile,
  setCropSource,
  setCropZoom,
  setCropOffset,
  notify,
}) {
  return (
    <form className="surface profile-form" onSubmit={saveProfile}>
      <div className="profile-head">
        <div>
          <h2>Personal details</h2>
          <p>
            {user.email} · {user.emailVerified ? 'Verified' : 'Unverified'}
          </p>
        </div>
        <label className="avatar avatar-edit" title="Click your profile icon to change photo">
          {selectedProfileImage || user.image ? (
            <img src={selectedProfileImage || user.image} alt="Profile" />
          ) : (
            user.name
              .split(' ')
              .map((x) => x[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()
          )}
          <input
            name="profileImage"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Change profile photo"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.size > 350000) {
                notify('Choose an image smaller than 350 KB.');
                event.target.value = '';
                return;
              }
              const reader = new FileReader();
              reader.onload = () => {
                setCropSource(String(reader.result || ''));
                setCropZoom(1);
                setCropOffset({ x: 0, y: 0 });
              };
              reader.readAsDataURL(file);
              event.target.value = '';
            }}
          />
        </label>
      </div>
      <label className="field">
        <span>Full name</span>
        <input name="name" defaultValue={user.name} required minLength="2" />
      </label>
      <label className="field">
        <span>Phone number</span>
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          defaultValue={user.phone || ''}
          maxLength="20"
          placeholder="+1 555 123 4567"
          pattern="[+0-9() .-]{7,20}"
          title="Use 7 to 15 digits; spaces, +, parentheses, dots, and hyphens are allowed."
        />
      </label>
      <button className="black-button">Save changes</button>
    </form>
  );
}
