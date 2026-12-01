# access-grants Specification

## Purpose
Horarios, credenciales guardadas como HMAC por propiedad y otorgamientos (sujeto, destino, horario, vigencia, efecto, usos) que definen quién puede pasar por dónde.

## Requirements

### Requirement: Schedules
The system SHALL allow defining schedules in a site of the active organization, each with a name of 1 to 100 characters unique in the site ignoring case and 1 to 20 time windows, where each window has one or more days of the week, a start time and an end time later than the start, in minutes of the day in the time zone of the site, from 00:00 up to 24:00.

#### Scenario: Create a schedule
- **WHEN** a caller with permission to manage access creates the schedule "Lunes a viernes de 8 a 17" with the days Monday to Friday from 08:00 to 17:00
- **THEN** the system responds with HTTP 201 and the schedule identifier, name and windows

#### Scenario: Invalid window
- **WHEN** a caller creates a schedule with a window without days, with an end not later than its start or with a time outside 00:00 to 24:00
- **THEN** the system responds with HTTP 400 and a problem details document that lists the windows field

#### Scenario: Duplicate schedule name
- **WHEN** a caller creates or renames a schedule with a name already used in the same site, ignoring case
- **THEN** the system responds with HTTP 409 and a problem details document with a stable error code

#### Scenario: List, modify and delete schedules
- **WHEN** a caller lists the schedules of a site, changes the windows of a schedule or deletes a schedule that no grant uses
- **THEN** the system responds with HTTP 200, 200 and 204 respectively

#### Scenario: Delete a schedule in use
- **WHEN** a caller deletes a schedule that a grant uses
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and the schedule is kept

### Requirement: Credentials
The system SHALL allow registering credentials for a subject of the same site, each with a type (rf, card or pin), a value of 1 to 64 characters and an optional validity period, SHALL store only a keyed hash of the value with a key specific to the site, and SHALL NOT return or log the value or its hash.

#### Scenario: Register a credential
- **WHEN** a caller with permission to manage access registers a card with a valid value for a subject of the site
- **THEN** the system responds with HTTP 201 and the credential identifier, subject, type and validity, without the value

#### Scenario: The value is never returned
- **WHEN** a caller lists or reads the credentials of a site
- **THEN** no response contains the value of a credential or its hash

#### Scenario: Duplicate credential in the site
- **WHEN** a caller registers a credential with the same type and value as another credential of the same site
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and no credential is created

#### Scenario: Same value in different sites
- **WHEN** a caller registers a card with the same value in two different sites
- **THEN** both credentials are created

#### Scenario: Subject of another site
- **WHEN** a caller registers a credential for a subject of another site, of another organization or that does not exist
- **THEN** the system responds with HTTP 400, the same response in all cases, with a problem details document that lists the subject field

#### Scenario: Invalid validity or type
- **WHEN** a caller registers a credential whose validity ends before it starts or with an unknown type
- **THEN** the system responds with HTTP 400 and a problem details document that lists the invalid fields

#### Scenario: List, modify and delete credentials
- **WHEN** a caller lists the credentials of a site, filtered or not by subject, changes the validity of a credential or deletes it
- **THEN** the system responds with HTTP 200, 200 and 204 respectively, and a deleted credential no longer opens any access point

### Requirement: Grants
The system SHALL allow creating grants in a site of the active organization, each with a subject of the site, a target that is a space or an access point of the site, an optional schedule of the site, an optional validity period, an effect (allow or deny), the origin `manual` and an optional maximum number of uses for allow grants.

#### Scenario: Create an allow grant to a space
- **WHEN** a caller with permission to manage access grants a subject access to unit 5B from Monday to Friday from 08:00 to 17:00
- **THEN** the system responds with HTTP 201 and the grant identifier, subject, target, schedule, validity, effect, origin and remaining uses

#### Scenario: Create a deny grant
- **WHEN** a caller creates a grant with the deny effect for a subject and a target
- **THEN** the system responds with HTTP 201 and the grant with the deny effect

#### Scenario: Target, subject or schedule outside the site
- **WHEN** a caller creates a grant whose subject, target or schedule belongs to another site, to another organization or does not exist
- **THEN** the system responds with HTTP 400, the same response in all cases, with a problem details document that lists the invalid field

#### Scenario: Invalid grant
- **WHEN** a caller creates a grant with a validity that ends before it starts, an unknown effect or target type, a maximum of uses lower than 1, or a maximum of uses on a deny grant
- **THEN** the system responds with HTTP 400 and a problem details document that lists the invalid fields

#### Scenario: List and delete grants
- **WHEN** a caller lists the grants of a site, filtered or not by subject, or deletes a grant
- **THEN** the system responds with HTTP 200 or 204, and a deleted grant stops applying to the next compilation and evaluation

### Requirement: Grant coverage
The system SHALL consider that a grant to a space covers every access point on the access path to that space (the access points that give access to the space or to one of its ancestors), and that a grant to an access point covers only that access point.

#### Scenario: Grant to a unit
- **WHEN** a subject holds an allow grant to unit 5B, whose access path has the main gate, the hall door of building A, the floor door and the unit door
- **THEN** the grant covers those four access points and no access point of building B

#### Scenario: Grant to an intermediate space
- **WHEN** a subject holds an allow grant to building A
- **THEN** the grant covers the main gate and the hall door of building A, and not the floor door or the unit door

#### Scenario: Grant to an access point
- **WHEN** a subject holds an allow grant to the pool door
- **THEN** the grant covers only the pool door

### Requirement: Access data isolation between organizations
The system SHALL store every schedule, credential and grant with the organization of its site and SHALL NOT read or write them outside the active organization, even if the application omits a filter.

#### Scenario: Direct query without a filter
- **WHEN** the application role queries the schedules, credentials or grants tables without a filter while organization A is active
- **THEN** only rows of organization A are returned

#### Scenario: Write with another organization
- **WHEN** the application role tries to insert or update a schedule, credential or grant with the identifier of an organization other than the active one
- **THEN** the database rejects the operation

#### Scenario: Resource of another organization through the API
- **WHEN** a caller requests, modifies or deletes a schedule, credential or grant that belongs to another organization
- **THEN** the system responds with HTTP 404, the same response as for one that does not exist, and nothing changes

### Requirement: Document entry method
The system SHALL keep, for every subject linked to a person of the registry, one credential of the document type derived from the document of that person, SHALL create it when the subject is linked, recompute it when the document of the person changes and delete it when the subject is unlinked or deleted, and SHALL store only the keyed hash of the document with the key of the site. The system SHALL NOT allow creating, modifying or deleting a document credential through the credential operations.

#### Scenario: Registering a person creates the document method
- **WHEN** a caller registers a subject with a complete person record whose document is DNI 30.123.456 of Argentina
- **THEN** the credentials of that subject include one of the document type, marked as automatic, without the number or its hash

#### Scenario: Correcting the document recomputes the method
- **WHEN** the document number of a linked person is corrected
- **THEN** the document credential of that subject matches the new document and no longer the old one

#### Scenario: Deleting the subject removes the method
- **WHEN** a subject linked to a person is deleted
- **THEN** its document credential no longer exists and no longer opens any access point

#### Scenario: Manual document credential
- **WHEN** a caller registers, modifies or deletes a credential of the document type through the credential operations
- **THEN** the system responds with HTTP 400 and nothing changes

#### Scenario: Subject without a person
- **WHEN** a subject has no person record
- **THEN** it has no document credential

### Requirement: Credential suspension
The system SHALL let callers with permission to manage access suspend and enable again any credential of the site, SHALL leave a suspended credential out of every compiled policy, and SHALL keep the suspension when a document credential is recomputed.

#### Scenario: Suspend a lost document
- **WHEN** an administrator suspends the document credential of a subject
- **THEN** that document is denied with the reason `credential_invalid` and the other credentials of the subject keep working

#### Scenario: Enable it again
- **WHEN** an administrator enables a suspended credential
- **THEN** it opens again where the grants of its subject allow

#### Scenario: Suspension survives a correction
- **WHEN** the document of a person whose document credential is suspended is corrected
- **THEN** the recomputed document credential stays suspended

### Requirement: Grants from occupancy
The system SHALL keep, for every current member of a group and every space the group occupies, one allow grant with the origin `occupancy` to that space, without schedule or use limit and valid for the intersection of the validity of the membership and of the occupancy, SHALL create, change and delete these grants as members and occupancies change, and SHALL NOT allow creating, modifying or deleting them through the grant operations.

#### Scenario: A new member gets access to the occupied unit
- **WHEN** a subject is added to a group that occupies unit 5B
- **THEN** the subject has an allow grant with the origin `occupancy` to 5B, which covers the doors of the path to 5B

#### Scenario: Leaving the group removes the access
- **WHEN** that subject is removed from the group, or the group stops occupying 5B
- **THEN** that grant no longer exists and no longer opens any access point

#### Scenario: Validity is the intersection
- **WHEN** a membership is valid until day 20 and the occupancy until day 30
- **THEN** the grant from occupancy is valid until day 20

#### Scenario: Manual operation on an occupancy grant
- **WHEN** a caller deletes a grant with the origin `occupancy` through the grant operations
- **THEN** the system responds with HTTP 400 and the grant is kept

#### Scenario: A manual deny still wins
- **WHEN** a member with an occupancy grant to 5B also has a manual deny grant to 5B
- **THEN** the decision at the door of 5B is deny with the reason `explicit_deny`

### Requirement: Grants to spaces that require reservation
The system SHALL reject manual allow grants to a space that requires reservation for everyone, or only for guests when the subject is not a member of any group of the site, and SHALL leave such allow grants, also to an ancestor of the space, out of the policy of the access points to that space. Grants with the origin `reservation` SHALL NOT be changed through the grant operations. Deny grants SHALL keep winning.

#### Scenario: Manual permit for everyone scope
- **WHEN** a caller creates a manual allow grant to a space that requires reservation for everyone
- **THEN** the system responds with HTTP 400 and a stable error code

#### Scenario: Manual permit for a guest
- **WHEN** a caller creates a manual allow grant to a space that requires reservation only for guests, for a subject who is not a member of any group
- **THEN** the system responds with HTTP 400 and a stable error code

#### Scenario: Manual permit for a member
- **WHEN** a caller creates a manual allow grant to that space for a member of a group of the site
- **THEN** the grant is created and opens the space

#### Scenario: A grant to the whole site does not bypass the reservation
- **WHEN** a guest has a manual allow grant to the root space of the site and no reservation
- **THEN** the guest is denied at the door of a space that requires reservation

#### Scenario: Manual operation on a reservation grant
- **WHEN** a caller deletes a grant with the origin `reservation` through the grant operations
- **THEN** the system responds with HTTP 400 and the grant is kept
