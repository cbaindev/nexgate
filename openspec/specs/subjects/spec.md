# subjects Specification

## Purpose
Registro mínimo de sujetos por propiedad (tipo y alias, sin datos personales) al que se refieren credenciales y otorgamientos.

## Requirements

### Requirement: Subject registry
The system SHALL allow registering subjects in a site of the active organization, each linked to a person of the platform registry with its full record, with an optional alias of up to 100 characters that defaults to the last names and first names of the person. The subject table SHALL keep only the link to the person and no personal data.

#### Scenario: Register a subject
- **WHEN** a caller with permission to manage access and people registers a subject in a site with a valid person record
- **THEN** the system responds with HTTP 201 and the subject identifier, site identifier, alias and the summary of its person

#### Scenario: Register a subject of an existing person
- **WHEN** a caller registers a subject with the document of a person already in the registry
- **THEN** the subject is linked to that person and the record is updated with the data sent

#### Scenario: Same person twice in a site
- **WHEN** a caller registers a subject for a person that already has a subject in the same site
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and no subject is created

#### Scenario: Invalid subject
- **WHEN** a caller registers a subject without a person record, with an invalid record or with an alias longer than 100 characters
- **THEN** the system responds with HTTP 400 and a problem details document that lists the invalid fields

#### Scenario: Site of another organization or that does not exist
- **WHEN** a caller registers a subject in a site that belongs to another organization or does not exist
- **THEN** the system responds with HTTP 404, the same response in both cases, and no subject is created

#### Scenario: Subject without a record
- **WHEN** a subject created before the registry existed is listed
- **THEN** it is marked as having an incomplete record, and a caller with permission to manage people can complete it with a person record

### Requirement: Subject listing, details, modification and deletion
The system SHALL list the subjects of a site ordered by the last names and first names of their persons, return a single subject, allow changing its alias, and allow deleting it only when no credential or grant refers to it. Deleting a subject SHALL NOT delete its person from the registry.

#### Scenario: List subjects
- **WHEN** a caller with permission to read access lists the subjects of a site
- **THEN** the system responds with HTTP 200 and only the subjects of that site, ordered by last names and first names, each with the summary of its person

#### Scenario: Modify a subject
- **WHEN** a caller with permission to manage access changes the alias of a subject
- **THEN** the system responds with HTTP 200 and the updated subject

#### Scenario: Delete a subject without credentials or grants
- **WHEN** a caller with permission to manage access deletes a subject that has no credentials and no grants
- **THEN** the system responds with HTTP 204, the subject no longer exists and its person stays in the registry

#### Scenario: Delete a subject in use
- **WHEN** a caller deletes a subject that has a credential or a grant
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and the subject is kept

#### Scenario: Subject of another organization
- **WHEN** a caller requests, modifies or deletes a subject that belongs to another organization
- **THEN** the system responds with HTTP 404, the same response as for a subject that does not exist, and nothing changes

### Requirement: Access permissions and site scope
The system SHALL require the access read permission to read subjects, schedules, credentials, grants, compiled policies and simulations, and the access manage permission to create, modify and delete them, and SHALL apply these permissions only to the sites they cover entirely (organization or site scope).

#### Scenario: Read without permission
- **WHEN** an authenticated caller without the access read permission lists the subjects of a site
- **THEN** the system responds with HTTP 403 and a problem details document with a stable error code

#### Scenario: Site outside the scope
- **WHEN** a caller whose access read permission has the scope of site A lists the subjects or grants of site B
- **THEN** the system responds with HTTP 404, the same response as for a site that does not exist

#### Scenario: Reader tries to manage
- **WHEN** a guard, who can read access but not manage it, registers a subject or creates a grant
- **THEN** the system responds with HTTP 403 and nothing changes

#### Scenario: Space scope does not cover access data
- **WHEN** a guard whose only assignment has the scope of a space lists the subjects of the site that contains it
- **THEN** the system responds with HTTP 404

### Requirement: Subject isolation between organizations
The system SHALL store every subject with the organization of its site and SHALL NOT read or write subjects outside the active organization, even if the application omits a filter.

#### Scenario: Direct query without a filter
- **WHEN** the application role queries the subjects table without a filter while organization A is active
- **THEN** only subjects of organization A are returned

#### Scenario: Write with another organization
- **WHEN** the application role tries to insert or update a subject with the identifier of an organization other than the active one
- **THEN** the database rejects the operation
