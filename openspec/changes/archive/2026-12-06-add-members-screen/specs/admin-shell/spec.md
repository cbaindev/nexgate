## ADDED Requirements

### Requirement: Members screen
The web application SHALL show, to users who can read members, the members of the active organization with their email and their role assignments, each with its scope in words and its validity when it has one, and SHALL let them filter the list by email. It SHALL show only members of the active organization.

#### Scenario: List members
- **WHEN** an administrator opens the members section
- **THEN** the application lists the members of the active organization by email, each with its roles and their scope, such as "Guardia · Propiedad Torre Norte"

#### Scenario: Space scope in words
- **WHEN** a member holds a role with the scope of a space
- **THEN** the role shows the property and the path of that space

#### Scenario: Filter by email
- **WHEN** an administrator types part of an email in the filter
- **THEN** the list shows only the members whose email contains it

#### Scenario: Another organization
- **WHEN** an administrator switches to another organization
- **THEN** the members section shows only the members of the new active organization

#### Scenario: Without permission to manage
- **WHEN** a user who can read members but not manage them opens the section
- **THEN** the application shows the list without the actions to invite, assign, revoke or remove

### Requirement: Member invitations
The web application SHALL let users who can manage members invite a person by email with one role and one scope (the organization, a property or a space), SHALL show the invitation link once with its expiration and a way to copy it, and SHALL keep the token neither in the address, nor in browser storage, nor in the data cache.

#### Scenario: Invite a guard to a property
- **WHEN** an administrator invites an email as guard with the scope of a property
- **THEN** the application shows the invitation link, its expiration and a button to copy it, and warns that the link is shown only once

#### Scenario: Invite with space scope
- **WHEN** an administrator chooses the scope of a space
- **THEN** the form asks for the property and then offers the spaces of that property by their path

#### Scenario: Invalid invitation
- **WHEN** an administrator sends an invitation with a malformed email or without a scope
- **THEN** the form marks the fields and sends nothing, and an error of the server is shown next to its field

#### Scenario: Link discarded
- **WHEN** the administrator closes the dialog of the invitation link
- **THEN** the token is no longer available in the application

### Requirement: Member roles and removal
The web application SHALL let users who can manage members assign a role with a scope and optional validity to a member, revoke a role and remove a member, asking for confirmation before revoking or removing, and SHALL show the message of the server when the action would leave the organization without an administrator.

#### Scenario: Assign a role with validity
- **WHEN** an administrator assigns the employee role with the scope of a property, valid until a date
- **THEN** the member shows the new role with its scope and its validity without reloading the page

#### Scenario: Revoke a role
- **WHEN** an administrator revokes a role of a member and confirms
- **THEN** the role no longer appears on that member

#### Scenario: Remove a member
- **WHEN** an administrator removes a member and confirms
- **THEN** the member no longer appears in the list

#### Scenario: Last administrator
- **WHEN** an administrator tries to remove the only administrator of the organization, or to revoke that role
- **THEN** the application shows the message of the server and the member keeps the role

### Requirement: Invitation acceptance page
The web application SHALL offer a page, reachable without a session from the invitation link, that accepts the invitation creating an account with a chosen password or, when the email already has an account, after signing in with that account, and SHALL show a single message for an invalid, expired or used link.

#### Scenario: Accept with a new account
- **WHEN** a person opens the invitation link, chooses a valid password twice and accepts
- **THEN** the application shows that the account was created and takes the person to sign in

#### Scenario: Passwords do not match
- **WHEN** the person types two different passwords
- **THEN** the form says that they do not match and sends nothing

#### Scenario: Email with an account
- **WHEN** the invitation is for an email that already has an account and the person is not signed in
- **THEN** the page asks to sign in with that account and, once signed in, a button accepts the invitation and enters the new organization

#### Scenario: Invalid link
- **WHEN** a person opens a link whose invitation does not exist, expired or was already used, and tries to accept it
- **THEN** the page shows a single message asking for a new invitation

#### Scenario: Token out of the address
- **WHEN** the page reads the token of the link
- **THEN** the token no longer appears in the address bar or in the browser history
