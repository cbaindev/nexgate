## MODIFIED Requirements

### Requirement: Site creation
The system SHALL allow creating a site inside the active organization with a name, a type (building, gated community, company or house) and a time zone, SHALL always assign the site to the active organization regardless of the request content, and SHALL create together with the site its root space, of the site type and with the same name as the site. If the root space cannot be created, the site SHALL NOT remain created.

#### Scenario: Valid site
- **WHEN** a caller with an active organization creates a site with a non-empty name, a valid type and a valid IANA time zone
- **THEN** the system responds with HTTP 201 and the site identifier, name, type, time zone and the identifier of the active organization

#### Scenario: New site has its root space
- **WHEN** a caller creates a site named "Torre Alvear" and then lists the spaces of that site
- **THEN** the list has exactly one space, of the site type, named "Torre Alvear", without a parent and with depth 0

#### Scenario: Unknown time zone
- **WHEN** a caller creates a site with a time zone that is not a valid IANA identifier
- **THEN** the system responds with HTTP 400 and a problem details document that lists the time zone field

#### Scenario: Unknown site type
- **WHEN** a caller creates a site with a type outside the allowed values
- **THEN** the system responds with HTTP 400 and a problem details document that lists the type field

#### Scenario: Duplicate site name
- **WHEN** a caller creates or renames a site with a name already used by another site of the same organization, ignoring case
- **THEN** the system responds with HTTP 409 and a problem details document with a stable error code, and the existing site is not changed

#### Scenario: Attempt to create a site in another organization
- **WHEN** a caller with an active organization sends a site creation request that names a different organization
- **THEN** the system ignores that value and creates the site in the active organization, or rejects the request, and in no case creates a site in the other organization

### Requirement: Site modification
The system SHALL allow changing the name, time zone and configuration of a site of the active organization, SHALL give its root space the new name when the name of the site changes, and SHALL NOT allow changing the organization a site belongs to.

#### Scenario: Rename a site
- **WHEN** a caller updates the name of a site of its active organization with a valid value
- **THEN** the system responds with HTTP 200 and the updated site

#### Scenario: Renaming a site renames its root space
- **WHEN** a caller renames a site from "Torre Alvear" to "Torre Alvear I" and then reads its root space
- **THEN** the root space is named "Torre Alvear I"

#### Scenario: Rename rejected keeps the root name
- **WHEN** a caller renames a site with a name already used by another site of the organization
- **THEN** the system responds with HTTP 409 and both the site and its root space keep their previous name

#### Scenario: Modify a site of another organization
- **WHEN** a caller tries to update a site that belongs to a different organization
- **THEN** the system responds with HTTP 404 and the site remains unchanged

## ADDED Requirements

### Requirement: Site deletion
The system SHALL let callers with the site management permission with organization scope delete an empty site of the active organization together with its root space. A site SHALL be empty when no module has anything in it besides the root: spaces, access points, subjects, schedules, credentials, grants, devices in any status, access events, or role assignments and pending invitations scoped to it or to its spaces. A site that is not empty SHALL be kept, with HTTP 409.

#### Scenario: Delete an empty site
- **WHEN** an administrator with organization scope deletes a site that has only its root space
- **THEN** the system responds with HTTP 204, the site no longer exists and neither does its root space

#### Scenario: Site with content
- **WHEN** an administrator deletes a site that has a building under its root and a registered device
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code and a message that mentions spaces and devices, and the site and its spaces are kept

#### Scenario: Site used as a role scope
- **WHEN** an administrator deletes a site that has only its root space but is the scope of a role assignment
- **THEN** the system responds with HTTP 409 and the site is kept

#### Scenario: Site with only past devices
- **WHEN** an administrator deletes a site whose only device was revoked
- **THEN** the system responds with HTTP 409 and the site is kept

#### Scenario: Delete without organization scope
- **WHEN** a caller whose site management permission has only the scope of that site or of one of its spaces deletes the site
- **THEN** the system responds with HTTP 403 and the site is kept

#### Scenario: Delete a site of another organization
- **WHEN** a caller deletes a site that belongs to a different organization or does not exist
- **THEN** the system responds with HTTP 404, the same response in both cases

### Requirement: Root space repair for existing sites
The system SHALL ensure, as part of the database migration command, that every existing site has exactly one root space with the name of the site, creating the missing roots and renaming the ones whose name differs, and running this step again SHALL change nothing.

#### Scenario: Site created before root spaces were automatic
- **WHEN** the migration command runs on a database with a site that has no spaces
- **THEN** the site has a root space of the site type with its name

#### Scenario: Root with another name
- **WHEN** the migration command runs on a database with a site named "Torre Norte" whose root is named "Edificio Norte"
- **THEN** the root is named "Torre Norte" and its descendants, access points and grants are unchanged

#### Scenario: Run twice
- **WHEN** the migration command runs twice in a row
- **THEN** the second run creates and renames nothing
