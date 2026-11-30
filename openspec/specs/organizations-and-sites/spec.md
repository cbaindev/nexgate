# organizations-and-sites Specification

## Purpose
Organizaciones (tenants) y sus propiedades: alta de organizaciones como operación de plataforma, consulta de la organización activa y alta, listado, consulta y modificación de propiedades con sus validaciones de nombre, tipo y zona horaria.

## Requirements

### Requirement: Organization creation
The system SHALL allow a platform operator to create an organization with a name and the email of its first administrator, SHALL assign the organization a unique opaque identifier and the active status, and SHALL create an invitation for that email with the administrator role at organization scope.

#### Scenario: Valid organization
- **WHEN** a platform operator creates an organization with a non-empty name of up to 200 characters and a valid administrator email
- **THEN** the system responds with HTTP 201, the organization identifier, its name, the active status and the identifier, expiration and acceptance token of the administrator invitation

#### Scenario: Invalid organization name
- **WHEN** a platform operator creates an organization with an empty name or a name longer than 200 characters
- **THEN** the system responds with HTTP 400 and a problem details document that lists the name field

#### Scenario: Invalid administrator email
- **WHEN** a platform operator creates an organization with a missing or malformed administrator email
- **THEN** the system responds with HTTP 400, a problem details document that lists the email field, and no organization is created

#### Scenario: Caller without platform access
- **WHEN** an authenticated caller that is not a platform operator tries to create an organization
- **THEN** the system responds with HTTP 403 and does not create the organization

#### Scenario: Anonymous caller
- **WHEN** a caller without an access token tries to create an organization
- **THEN** the system responds with HTTP 401 and does not create the organization

### Requirement: Active organization details
The system SHALL let a caller read the details of its active organization and SHALL NOT let it read the details of any other organization.

#### Scenario: Read the active organization
- **WHEN** a caller with an active organization requests that organization
- **THEN** the system responds with HTTP 200 and the organization identifier, name and status

#### Scenario: Active organization that does not exist
- **WHEN** a caller whose active organization identifier does not match any visible organization requests its active organization
- **THEN** the system responds with HTTP 404 and reveals nothing about other organizations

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

### Requirement: Site listing and details
The system SHALL list and return only the sites of the active organization.

#### Scenario: List sites
- **WHEN** a caller with an active organization lists sites
- **THEN** the system responds with HTTP 200 and only the sites of that organization, ordered by name

#### Scenario: Read a site of the active organization
- **WHEN** a caller requests a site that belongs to its active organization
- **THEN** the system responds with HTTP 200 and the site details

#### Scenario: Read a site of another organization
- **WHEN** a caller requests a site that belongs to a different organization
- **THEN** the system responds with HTTP 404, the same response as for a site that does not exist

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

### Requirement: Active organization required for business operations
The system SHALL reject every organization-scoped operation that is made without an active organization.

#### Scenario: Site operation without an active organization
- **WHEN** a caller without an active organization lists, reads, creates or updates sites
- **THEN** the system responds with HTTP 403 and a problem details document with a stable error code that indicates the missing organization context

### Requirement: Site operations authorized by role scope
The system SHALL allow site operations only to callers whose effective permissions cover them, and SHALL limit a caller with site-scoped permissions to the sites of its scope. A caller whose site read permission has the scope of a space SHALL be able to read the site that contains that space, and a space scope SHALL NOT allow creating or modifying sites.

#### Scenario: Site-scoped reader lists sites
- **WHEN** a caller whose only site permission is reading sites with the scope of one site lists sites
- **THEN** the system responds with HTTP 200 and only that site

#### Scenario: Site-scoped reader reads another site
- **WHEN** a caller with site-scoped permissions requests a site of the active organization outside its scope
- **THEN** the system responds with HTTP 404, the same response as for a site that does not exist

#### Scenario: Space-scoped reader lists sites
- **WHEN** a caller whose only site read permission has the scope of a space of site A lists sites or reads site A
- **THEN** the system responds with HTTP 200 and only site A

#### Scenario: Space-scoped manager modifies its site
- **WHEN** an administrator whose only assignment has the scope of a space of site A updates site A
- **THEN** the system responds with HTTP 403 and the site remains unchanged

#### Scenario: Create a site without organization scope
- **WHEN** a caller whose site management permission has only site or space scope creates a site
- **THEN** the system responds with HTTP 403 and no site is created

#### Scenario: Modify a site within scope
- **WHEN** a caller with the site management permission for one site updates that site with valid values
- **THEN** the system responds with HTTP 200 and the updated site

#### Scenario: Reader tries to modify a site
- **WHEN** a caller that can read but not manage sites updates a site it can read
- **THEN** the system responds with HTTP 403 and the site remains unchanged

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
